import { Router, Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { appStore, generateId, PlanMode, StoredReadingPlan } from '../services/appStore';
import { dataStore } from '../services/dataStore';
import { getRequestOwnerId } from '../services/localAuth';

const router = Router();
const GENERATED_MUSIC_DIR = path.join(__dirname, '../../public/generated_music');
const MUSIC_META_FILE = path.join(__dirname, '../../data/app_store/generated_music.json');

interface GeneratedMusicTrack {
  id: string;
  title: string;
  prompt: string;
  model: string;
  url: string;
  mimeType: string;
  caption?: string;
  createdAt: string;
}

function readMusicIndex(): GeneratedMusicTrack[] {
  try {
    if (!fs.existsSync(MUSIC_META_FILE)) return [];
    const parsed = JSON.parse(fs.readFileSync(MUSIC_META_FILE, 'utf-8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeMusicIndex(items: GeneratedMusicTrack[]): void {
  const dir = path.dirname(MUSIC_META_FILE);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(MUSIC_META_FILE, JSON.stringify(items.slice(0, 40), null, 2), 'utf-8');
}

function computeMetrics(plan: StoredReadingPlan) {
  const totalSecTarget = Math.max(plan.totalHoursTarget * 3600, 1);
  let pct = 0;
  if (plan.mode === 'timer') {
    pct = Math.min(100, Math.round((plan.totalSecondsLogged / totalSecTarget) * 1000) / 10);
  } else {
    pct = Math.min(100, Math.round((plan.completedDays.length / Math.max(plan.days, 1)) * 1000) / 10);
  }

  const stage =
    pct >= 95
      ? 'Sanctuary Tree'
      : pct >= 70
      ? 'Branching Oak'
      : pct >= 45
      ? 'Young Tree'
      : pct >= 20
      ? 'Sapling'
      : pct >= 5
      ? 'Sprout'
      : 'Planted Seed';

  const todayStr = new Date().toISOString().slice(0, 10);
  const todaySeconds = plan.lastLoggedDate === todayStr ? plan.todaySecondsLogged : 0;

  return {
    ...plan,
    todaySecondsLogged: todaySeconds,
    progressPct: pct,
    stage,
    totalHoursLogged: Math.round((plan.totalSecondsLogged / 3600) * 100) / 100,
    dailyTargetMinutes: Math.round(plan.hoursPerDay * 60),
    chaptersPerDay: plan.totalChapters ? Math.max(1, Math.ceil(plan.totalChapters / Math.max(plan.days, 1))) : undefined
  };
}

/**
 * GET /api/plans
 */
router.get('/', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const plans = appStore.listPlans(ownerId).map(computeMetrics);
  res.json({
    success: true,
    data: plans,
    meta: {
      lyriaConfigured: Boolean(process.env.GEMINI_API_KEY),
      musicEngine: process.env.GEMINI_API_KEY ? 'lyria-3.5-ready' : 'local-studio-synth'
    }
  });
});

/**
 * POST /api/plans
 */
router.post('/', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const {
    title,
    mode,
    days,
    hoursPerDay,
    startTime,
    endTime,
    alarmEnabled,
    ringtoneId,
    startBookId,
    endBookId
  } = req.body || {};

  const safeMode: PlanMode = mode === 'books' ? 'books' : 'timer';
  const safeDays = Math.min(Math.max(parseInt(String(days || 30), 10) || 30, 1), 365);
  const safeHours = Math.min(Math.max(parseFloat(String(hoursPerDay || 2)) || 2, 0.25), 12);
  const safeStart = /^\d{2}:\d{2}$/.test(String(startTime || '')) ? String(startTime) : '06:00';
  const safeEnd = /^\d{2}:\d{2}$/.test(String(endTime || '')) ? String(endTime) : '08:00';

  let startBookName: string | undefined;
  let endBookName: string | undefined;
  let totalChapters: number | undefined;
  let bStart: number | undefined;
  let bEnd: number | undefined;

  if (safeMode === 'books') {
    const s = Math.min(Math.max(parseInt(String(startBookId || 1), 10) || 1, 1), 66);
    const e = Math.min(Math.max(parseInt(String(endBookId || 66), 10) || 66, s), 66);
    bStart = s;
    bEnd = e;
    const sb = dataStore.getBook(s);
    const eb = dataStore.getBook(e);
    startBookName = sb?.bookName;
    endBookName = eb?.bookName;
    let sum = 0;
    for (let id = s; id <= e; id++) {
      sum += dataStore.getBook(id)?.chapterCount || 0;
    }
    totalChapters = sum;
  }

  const totalHoursTarget = Math.round(safeDays * safeHours * 100) / 100;
  const now = new Date().toISOString();
  const defaultTitle =
    safeMode === 'books'
      ? `${startBookName || 'Genesis'} → ${endBookName || 'Revelation'} (${safeDays}d)`
      : `${safeDays} days × ${safeHours} hr/day (${totalHoursTarget} hrs)`;

  const plan: StoredReadingPlan = {
    id: generateId('plan'),
    ownerId,
    title: String(title || defaultTitle).trim().slice(0, 120),
    mode: safeMode,
    days: safeDays,
    hoursPerDay: safeHours,
    totalHoursTarget,
    totalSecondsLogged: 0,
    todaySecondsLogged: 0,
    lastLoggedDate: '',
    startTime: safeStart,
    endTime: safeEnd,
    alarmEnabled: Boolean(alarmEnabled ?? true),
    ringtoneId: String(ringtoneId || 'morning-grace').slice(0, 48),
    startBookId: bStart,
    endBookId: bEnd,
    startBookName,
    endBookName,
    totalChapters,
    completedDays: [],
    streakDays: 0,
    createdAt: now,
    updatedAt: now
  };

  appStore.upsertPlan(plan);
  res.status(201).json({ success: true, data: computeMetrics(plan) });
});

/**
 * PATCH /api/plans/:id/log
 * Log reading seconds, toggle a completed day, or update alarm/ringtone settings.
 */
router.patch('/:id/log', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const plan = appStore.getPlan(req.params.id, ownerId);
  if (!plan) {
    res.status(404).json({ success: false, error: 'Plan not found.' });
    return;
  }

  const { addSeconds, toggleDay, alarmEnabled, startTime, endTime, ringtoneId } = req.body || {};
  const todayStr = new Date().toISOString().slice(0, 10);

  if (typeof addSeconds === 'number' && addSeconds > 0) {
    const safeAdd = Math.min(Math.round(addSeconds), 12 * 3600);
    plan.totalSecondsLogged += safeAdd;
    if (plan.lastLoggedDate === todayStr) {
      plan.todaySecondsLogged += safeAdd;
    } else {
      const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
      plan.streakDays = plan.lastLoggedDate === yesterday ? plan.streakDays + 1 : Math.max(plan.streakDays, 1);
      plan.todaySecondsLogged = safeAdd;
      plan.lastLoggedDate = todayStr;
    }
    const dayNum = Math.min(plan.days, Math.max(1, plan.completedDays.length + 1));
    if (plan.todaySecondsLogged >= plan.hoursPerDay * 3600 && !plan.completedDays.includes(dayNum)) {
      plan.completedDays.push(dayNum);
      plan.completedDays.sort((a, b) => a - b);
    }
  }

  if (typeof toggleDay === 'number' && toggleDay >= 1 && toggleDay <= plan.days) {
    if (plan.completedDays.includes(toggleDay)) {
      plan.completedDays = plan.completedDays.filter(d => d !== toggleDay);
    } else {
      plan.completedDays.push(toggleDay);
      plan.completedDays.sort((a, b) => a - b);
      if (plan.lastLoggedDate !== todayStr) {
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
        plan.streakDays = plan.lastLoggedDate === yesterday ? plan.streakDays + 1 : Math.max(plan.streakDays, 1);
        plan.lastLoggedDate = todayStr;
      }
    }
  }

  if (typeof alarmEnabled === 'boolean') plan.alarmEnabled = alarmEnabled;
  if (typeof startTime === 'string' && /^\d{2}:\d{2}$/.test(startTime)) plan.startTime = startTime;
  if (typeof endTime === 'string' && /^\d{2}:\d{2}$/.test(endTime)) plan.endTime = endTime;
  if (typeof ringtoneId === 'string' && ringtoneId.trim()) plan.ringtoneId = ringtoneId.trim().slice(0, 48);

  plan.updatedAt = new Date().toISOString();
  appStore.upsertPlan(plan);
  res.json({ success: true, data: computeMetrics(plan) });
});

/**
 * DELETE /api/plans/:id
 */
router.delete('/:id', (req: Request, res: Response) => {
  const ownerId = getRequestOwnerId(req) || 'public';
  const ok = appStore.deletePlan(req.params.id, ownerId);
  if (!ok) {
    res.status(404).json({ success: false, error: 'Plan not found.' });
    return;
  }
  res.json({ success: true });
});

/**
 * GET /api/plans/music-status
 * Documents live Lyria 3.5 availability honestly.
 */
router.get('/music-status', (_req: Request, res: Response) => {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY?.trim());
  res.json({
    success: true,
    data: {
      model: 'lyria-3.5',
      apiVersion: 'v1beta',
      liveKeyConfigured: hasGemini,
      fallback: 'local-webaudio-wav-synth',
      generatedCount: readMusicIndex().length,
      message: hasGemini
        ? 'GEMINI_API_KEY is configured — Lyria 3.5 (v1beta) is ready to generate peaceful music & songs.'
        : 'Add a paid-tier GEMINI_API_KEY to backend/.env (or Render env vars) to generate live Lyria 3.5 songs/BGMs. Built-in Web Audio tracks work offline below.'
    }
  });
});

/**
 * GET /api/plans/music
 * Lists previously generated Lyria 3.5 audio tracks saved on disk.
 */
router.get('/music', (_req: Request, res: Response) => {
  res.json({ success: true, data: readMusicIndex() });
});

/**
 * POST /api/plans/music/generate
 * Calls Gemini API v1beta model `lyria-3.5:generateContent` when GEMINI_API_KEY is configured.
 * Never fabricates fake AI audio when the key is missing or rejected.
 */
router.post('/music/generate', async (req: Request, res: Response) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    res.status(503).json({
      success: false,
      code: 'LYRIA_KEY_MISSING',
      error: 'GEMINI_API_KEY is not configured in backend/.env. Add a paid-tier Google Gemini API key (v1beta) to generate real Lyria 3.5 music. Local Web Audio tracks remain available below.'
    });
    return;
  }

  const prompt = String(req.body?.prompt || '').trim();
  const title = String(req.body?.title || 'Peaceful Scripture BGM').trim().slice(0, 80);
  const style = String(req.body?.style || 'instrumental').trim();

  if (prompt.length < 8) {
    res.status(400).json({ success: false, error: 'Please describe the peaceful music mood or lyrics (at least 8 characters).' });
    return;
  }

  const fullPrompt =
    style === 'song'
      ? `Peaceful English Christian devotional worship song, calm acoustic guitar and felt piano, warm reverent tone, slow tempo around 68 BPM. ${prompt}`.slice(0, 1200)
      : `Peaceful minimal instrumental ambient worship BGM for quiet Bible reading, no drums, soft felt piano, warm cello pad and gentle harp harmonics, calm slow tempo around 64 BPM. ${prompt}`.slice(0, 1200);

  try {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/lyria-3.5:generateContent?key=${encodeURIComponent(apiKey)}`;
    const resp = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: fullPrompt }] }]
      }),
      signal: AbortSignal.timeout(90000)
    });

    const data = (await resp.json().catch(() => ({}))) as {
      error?: { message?: string; status?: string };
      candidates?: Array<{
        content?: {
          parts?: Array<{
            text?: string;
            inlineData?: { mimeType?: string; data?: string };
          }>;
        };
      }>;
    };

    if (!resp.ok) {
      res.status(resp.status === 401 || resp.status === 403 ? 403 : 502).json({
        success: false,
        code: 'LYRIA_API_ERROR',
        error: data?.error?.message || `Lyria 3.5 request failed (HTTP ${resp.status}). Verify GEMINI_API_KEY billing tier and v1beta access.`
      });
      return;
    }

    const parts = data?.candidates?.[0]?.content?.parts || [];
    const audioPart = parts.find(p => p.inlineData?.data && (p.inlineData.mimeType || '').startsWith('audio/'));
    if (!audioPart?.inlineData?.data) {
      res.status(502).json({
        success: false,
        code: 'LYRIA_EMPTY_AUDIO',
        error: 'Lyria 3.5 responded without inline audio data.'
      });
      return;
    }

    const mimeType = audioPart.inlineData.mimeType || 'audio/mp3';
    const ext = mimeType.includes('wav') ? 'wav' : mimeType.includes('ogg') ? 'ogg' : 'mp3';
    const id = generateId('lyria');
    const filename = `${id}.${ext}`;
    if (!fs.existsSync(GENERATED_MUSIC_DIR)) fs.mkdirSync(GENERATED_MUSIC_DIR, { recursive: true });
    fs.writeFileSync(path.join(GENERATED_MUSIC_DIR, filename), Buffer.from(audioPart.inlineData.data, 'base64'));

    const captionPart = parts.find(p => p.text)?.text;
    const track: GeneratedMusicTrack = {
      id,
      title,
      prompt: prompt.slice(0, 400),
      model: 'lyria-3.5',
      url: `/generated_music/${filename}`,
      mimeType,
      caption: captionPart?.slice(0, 400),
      createdAt: new Date().toISOString()
    };
    writeMusicIndex([track, ...readMusicIndex()]);
    res.status(201).json({ success: true, data: track });
  } catch (err: any) {
    res.status(502).json({
      success: false,
      code: 'LYRIA_NETWORK_ERROR',
      error: err?.message || 'Could not reach Gemini Lyria 3.5 API.'
    });
  }
});

export default router;
