import { Router, Request, Response } from 'express';
import { appStore, generateId, PlanMode, StoredReadingPlan } from '../services/appStore';
import { dataStore } from '../services/dataStore';
import { getRequestOwnerId } from '../services/localAuth';

const router = Router();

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
  const hasGemini = Boolean(process.env.GEMINI_API_KEY);
  res.json({
    success: true,
    data: {
      model: 'lyria-3.5',
      apiVersion: 'v1beta',
      liveKeyConfigured: hasGemini,
      fallback: 'local-webaudio-wav-synth',
      message: hasGemini
        ? 'GEMINI_API_KEY is configured for Lyria 3.5 (paid Gemini API tier required).'
        : 'Using real local Web Audio multi-voice studio synthesis (.wav downloadable). Set GEMINI_API_KEY in backend/.env to enable Lyria 3.5 cloud vocal tracks.'
    }
  });
});

export default router;
