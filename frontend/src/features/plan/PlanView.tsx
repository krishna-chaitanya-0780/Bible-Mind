import { useEffect, useState, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Play,
  Pause,
  Check,
  Bell,
  BellOff,
  CalendarPlus,
  Music,
  Volume2,
  Square,
  Download,
  Trash2,
  Plus,
  Trees,
  Mountain,
  Loader2,
  RotateCcw
} from 'lucide-react';
import { api, GeneratedMusicTrack, mediaUrl, PlanMode, ReadingPlan } from '../../lib/api';
import { useApp } from '../../contexts/AppContext';
import { GrowingTree3D } from './GrowingTree3D';
import { AUDIO_TRACKS, AudioTrack, downloadTrackWav, playTrack, stopAudio } from './soundEngine';

function formatTimer(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function downloadAlarmIcs(plan: ReadingPlan) {
  const [sh, sm] = plan.startTime.split(':');
  const [eh, em] = plan.endTime.split(':');
  const today = new Date();
  const ymd = `${today.getFullYear()}${String(today.getMonth() + 1).padStart(2, '0')}${String(today.getDate()).padStart(2, '0')}`;
  const ics = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Bible Mind//Reading Plan//EN',
    'BEGIN:VEVENT',
    `UID:${plan.id}@biblemind.app`,
    `DTSTART:${ymd}T${sh}${sm}00`,
    `DTEND:${ymd}T${eh}${em}00`,
    `RRULE:FREQ=DAILY;COUNT=${plan.days}`,
    `SUMMARY:Bible Reading — ${plan.title}`,
    `DESCRIPTION:${plan.hoursPerDay} hr daily reading plan (${plan.totalHoursTarget} total hrs). Keep your tree growing!`,
    'BEGIN:VALARM',
    'TRIGGER:-PT5M',
    'ACTION:DISPLAY',
    'DESCRIPTION:Time to open Bible Mind and read today',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bible-plan-${plan.days}days.ics`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const ASCENT_NODES = [
  { pct: 0, label: 'Rooted', sub: 'Day 1 started', x: 50, y: 86, side: 'right' as const },
  { pct: 20, label: 'In Control', sub: 'Habit forming', x: 35, y: 69, side: 'left' as const },
  { pct: 45, label: '7 Days Steady', sub: 'Growing rhythm', x: 49, y: 53, side: 'right' as const },
  { pct: 70, label: 'Focused Mind', sub: 'Deep roots', x: 41, y: 37, side: 'left' as const },
  { pct: 100, label: 'Peak State', sub: 'Sanctuary complete', x: 53, y: 19, side: 'right' as const }
];

export default function PlanView() {
  const { books, theme, setTab, notify } = useApp();
  const [plans, setPlans] = useState<ReadingPlan[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [stageView, setStageView] = useState<'tree' | 'ascent'>('tree');
  const [creatorOpen, setCreatorOpen] = useState(false);

  // Plan builder state
  const [mode, setMode] = useState<PlanMode>('timer');
  const [days, setDays] = useState(30);
  const [hoursPerDay, setHoursPerDay] = useState(2);
  const [startTime, setStartTime] = useState('06:00');
  const [endTime, setEndTime] = useState('08:00');
  const [startBookId, setStartBookId] = useState(1);
  const [endBookId, setEndBookId] = useState(66);
  const [ringtoneId, setRingtoneId] = useState('morning-grace');
  const [creating, setCreating] = useState(false);

  // Live reading timer
  const [running, setRunning] = useState(false);
  const [sessionSec, setSessionSec] = useState(0);
  const [ringingModal, setRingingModal] = useState(false);
  const [playingTrackId, setPlayingTrackId] = useState<string | null>(null);
  const [musicInfo, setMusicInfo] = useState<string>('');
  const [lyriaReady, setLyriaReady] = useState<boolean>(false);
  const [lyriaTracks, setLyriaTracks] = useState<GeneratedMusicTrack[]>([]);
  const [lyriaTitle, setLyriaTitle] = useState('Morning Still Waters BGM');
  const [lyriaPrompt, setLyriaPrompt] = useState('Soft felt piano with gentle cello drone and distant harp harmonics for peaceful morning Bible meditation');
  const [lyriaStyle, setLyriaStyle] = useState<'instrumental' | 'song'>('instrumental');
  const [lyriaGenerating, setLyriaGenerating] = useState(false);
  const [lyriaError, setLyriaError] = useState<string | null>(null);
  const lastAlarmKey = useRef<string>('');

  const loadPlans = useCallback(() => {
    setLoading(true);
    api
      .getPlans()
      .then(list => {
        setPlans(list);
        if (list.length > 0 && !list.some(p => p.id === activeId)) {
          setActiveId(list[0].id);
        } else if (list.length === 0) {
          setCreatorOpen(true);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [activeId]);

  useEffect(() => {
    loadPlans();
    api
      .getMusicStatus()
      .then(s => {
        setMusicInfo(s.message);
        setLyriaReady(Boolean(s.liveKeyConfigured));
      })
      .catch(() => {});
    api
      .getGeneratedMusic()
      .then(list => setLyriaTracks(list))
      .catch(() => {});
    return () => stopAudio();
  }, []);

  const handleGenerateLyria = async (e: React.FormEvent) => {
    e.preventDefault();
    setLyriaError(null);
    setLyriaGenerating(true);
    try {
      const created = await api.generateLyriaMusic({
        title: lyriaTitle.trim() || 'Peaceful Scripture BGM',
        prompt: lyriaPrompt.trim(),
        style: lyriaStyle
      });
      setLyriaTracks(prev => [created, ...prev]);
      notify(`Created "${created.title}" with Lyria 3.5`);
    } catch (err: any) {
      setLyriaError(err?.message || 'Could not generate Lyria 3.5 track.');
    } finally {
      setLyriaGenerating(false);
    }
  };

  const activePlan = plans.find(p => p.id === activeId) || plans[0] || null;

  // Live stopwatch
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSessionSec(prev => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Daily browser alarm watcher (checks every 15s for HH:MM match)
  useEffect(() => {
    if (!activePlan || !activePlan.alarmEnabled) return;
    const check = () => {
      const now = new Date();
      const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      const key = `${now.toDateString()}-${hhmm}-${activePlan.id}`;
      if (hhmm === activePlan.startTime && lastAlarmKey.current !== key) {
        lastAlarmKey.current = key;
        setRingingModal(true);
        const track = AUDIO_TRACKS.find(t => t.id === activePlan.ringtoneId) || AUDIO_TRACKS[0];
        playTrack(track, () => setPlayingTrackId(null));
        setPlayingTrackId(track.id);
        if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
          new Notification('Bible Mind Reading Time', {
            body: `Time for ${activePlan.title} (${activePlan.startTime}–${activePlan.endTime})`
          });
        }
      }
    };
    const t = window.setInterval(check, 15000);
    return () => window.clearInterval(t);
  }, [activePlan]);

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreating(true);
    try {
      const created = await api.createPlan({
        mode,
        days,
        hoursPerDay,
        startTime,
        endTime,
        alarmEnabled: true,
        ringtoneId,
        startBookId: mode === 'books' ? startBookId : undefined,
        endBookId: mode === 'books' ? endBookId : undefined
      });
      setPlans(prev => [created, ...prev]);
      setActiveId(created.id);
      setCreatorOpen(false);
      notify(`Plan started — ${created.totalHoursTarget} total hours`);
    } catch (err: any) {
      notify(err.message || 'Could not create plan', 'error');
    } finally {
      setCreating(false);
    }
  };

  const handleLogSession = async (extraSeconds?: number) => {
    if (!activePlan) return;
    const secs = extraSeconds ?? sessionSec;
    if (secs <= 0) {
      notify('Start the timer or use +15 min quick log');
      return;
    }
    try {
      const updated = await api.updatePlanLog(activePlan.id, { addSeconds: secs });
      setPlans(prev => prev.map(p => (p.id === updated.id ? updated : p)));
      if (!extraSeconds) {
        setRunning(false);
        setSessionSec(0);
      }
      notify(`Logged ${Math.max(1, Math.round(secs / 60))} min — tree grew to ${updated.progressPct}%`);
    } catch (err: any) {
      notify(err.message || 'Could not log reading time', 'error');
    }
  };

  const handleToggleDay = async (dayNum: number) => {
    if (!activePlan) return;
    try {
      const updated = await api.updatePlanLog(activePlan.id, { toggleDay: dayNum });
      setPlans(prev => prev.map(p => (p.id === updated.id ? updated : p)));
    } catch {}
  };

  const handleToggleAlarm = async () => {
    if (!activePlan) return;
    const next = !activePlan.alarmEnabled;
    if (next && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      await Notification.requestPermission().catch(() => {});
    }
    try {
      const updated = await api.updatePlanLog(activePlan.id, { alarmEnabled: next });
      setPlans(prev => prev.map(p => (p.id === updated.id ? updated : p)));
      notify(next ? `Daily alarm armed for ${updated.startTime}` : 'Daily alarm paused');
    } catch {}
  };

  const handleDeletePlan = async (id: string) => {
    try {
      await api.deletePlan(id);
      const next = plans.filter(p => p.id !== id);
      setPlans(next);
      setActiveId(next[0]?.id || null);
      if (next.length === 0) setCreatorOpen(true);
      notify('Plan removed');
    } catch {}
  };

  const togglePlayTrack = (track: AudioTrack) => {
    if (playingTrackId === track.id) {
      stopAudio();
      setPlayingTrackId(null);
      return;
    }
    setPlayingTrackId(track.id);
    playTrack(track, () => setPlayingTrackId(null));
  };

  const liveProgressPct = activePlan
    ? Math.min(
        100,
        activePlan.mode === 'timer'
          ? Math.round(((activePlan.totalSecondsLogged + sessionSec) / Math.max(activePlan.totalHoursTarget * 3600, 1)) * 1000) / 10
          : activePlan.progressPct
      )
    : 12;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-7 lg:py-9 space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-rule/60">
        <div>
          <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-[-0.02em] text-ink">
            Reading <span className="italic font-normal text-muted">plan</span>
          </h1>
          <p className="mt-2 text-sm text-muted max-w-2xl">
            Set a timer plan (like 30 days × 2 hrs = 60 hrs) or book-to-book schedule. Watch your 3D sanctuary tree grow and track every summit milestone.
          </p>
        </div>

        <button
          onClick={() => setCreatorOpen(o => !o)}
          className="btn-press self-start sm:self-auto h-10 px-5 rounded-full bg-primary text-primary-fg text-sm font-medium inline-flex items-center gap-2"
        >
          <Plus size={15} />
          {creatorOpen ? 'Close builder' : 'New plan'}
        </button>
      </div>

      {/* Plan Builder */}
      <AnimatePresence>
        {creatorOpen && (
          <motion.form
            onSubmit={handleCreatePlan}
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="rounded-3xl bg-pure shadow-soft p-6 space-y-5">
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMode('timer')}
                  className={`btn-press h-9 px-4 rounded-full text-xs font-medium border ${
                    mode === 'timer' ? 'bg-primary text-primary-fg border-primary' : 'bg-sheet text-muted border-rule/70'
                  }`}
                >
                  Hours & Timer plan (e.g. 30 × 2h = 60 hrs)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('books')}
                  className={`btn-press h-9 px-4 rounded-full text-xs font-medium border ${
                    mode === 'books' ? 'bg-primary text-primary-fg border-primary' : 'bg-sheet text-muted border-rule/70'
                  }`}
                >
                  Book-to-Book / Day-to-Day
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <label className="text-xs text-muted space-y-1">
                  <span>Days</span>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={days}
                    onChange={e => setDays(Math.max(1, Number(e.target.value)))}
                    className="w-full h-10 px-3 rounded-xl bg-sheet border border-rule/70 text-sm text-ink"
                  />
                </label>
                <label className="text-xs text-muted space-y-1">
                  <span>Hours / day</span>
                  <input
                    type="number"
                    min={0.25}
                    max={12}
                    step={0.25}
                    value={hoursPerDay}
                    onChange={e => setHoursPerDay(Math.max(0.25, Number(e.target.value)))}
                    className="w-full h-10 px-3 rounded-xl bg-sheet border border-rule/70 text-sm text-ink"
                  />
                </label>
                <label className="text-xs text-muted space-y-1">
                  <span>Start alarm</span>
                  <input
                    type="time"
                    value={startTime}
                    onChange={e => setStartTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-sheet border border-rule/70 text-sm text-ink"
                  />
                </label>
                <label className="text-xs text-muted space-y-1">
                  <span>End time</span>
                  <input
                    type="time"
                    value={endTime}
                    onChange={e => setEndTime(e.target.value)}
                    className="w-full h-10 px-3 rounded-xl bg-sheet border border-rule/70 text-sm text-ink"
                  />
                </label>
              </div>

              {mode === 'books' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="text-xs text-muted space-y-1">
                    <span>From book</span>
                    <select
                      value={startBookId}
                      onChange={e => setStartBookId(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl bg-sheet border border-rule/70 text-sm text-ink"
                    >
                      {books.map(b => (
                        <option key={b.bookId} value={b.bookId}>{b.bookName}</option>
                      ))}
                    </select>
                  </label>
                  <label className="text-xs text-muted space-y-1">
                    <span>To book</span>
                    <select
                      value={endBookId}
                      onChange={e => setEndBookId(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl bg-sheet border border-rule/70 text-sm text-ink"
                    >
                      {books.filter(b => b.bookId >= startBookId).map(b => (
                        <option key={b.bookId} value={b.bookId}>{b.bookName}</option>
                      ))}
                    </select>
                  </label>
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="text-sm text-ink">
                    Total:{' '}
                    <span className="font-mono font-semibold text-accent">
                      {days} × {hoursPerDay} hr = {Math.round(days * hoursPerDay * 100) / 100} hrs
                    </span>
                  </div>
                  <select
                    aria-label="Alarm ringtone"
                    value={ringtoneId}
                    onChange={e => setRingtoneId(e.target.value)}
                    className="h-9 px-3 rounded-full bg-sheet border border-rule/70 text-xs text-ink"
                  >
                    {AUDIO_TRACKS.filter(t => t.kind === 'ringtone').map(t => (
                      <option key={t.id} value={t.id}>
                        Tone: {t.title}
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={creating}
                  className="btn-press h-10 px-6 rounded-full bg-primary text-primary-fg text-sm font-medium inline-flex items-center gap-2"
                >
                  {creating && <Loader2 size={14} className="animate-spin" />}
                  Start plan & plant tree
                </button>
              </div>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Main Split Stage: 3D Growing Tree / Your Ascent Summit + Live Timer & Alarm */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1fr)_360px] gap-6 items-start">
        {/* Visual Hero Card */}
        <section className="rounded-3xl bg-pure shadow-book overflow-hidden">
          <div className="px-5 sm:px-7 pt-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-medium text-accent">
                {activePlan ? `${activePlan.stage} · ${liveProgressPct}%` : 'Seed ready to grow'}
              </p>
              <h2 className="font-display text-2xl text-ink mt-0.5">
                {stageView === 'tree' ? 'Your sanctuary tree' : 'Your Ascent'}
              </h2>
            </div>

            <div className="flex gap-1 p-1 rounded-full bg-sheet">
              <button
                onClick={() => setStageView('tree')}
                className={`btn-press h-8 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                  stageView === 'tree' ? 'bg-pure text-ink shadow-soft' : 'text-muted'
                }`}
              >
                <Trees size={13} />
                3D Tree
              </button>
              <button
                onClick={() => setStageView('ascent')}
                className={`btn-press h-8 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 ${
                  stageView === 'ascent' ? 'bg-pure text-ink shadow-soft' : 'text-muted'
                }`}
              >
                <Mountain size={13} />
                Your Ascent
              </button>
            </div>
          </div>

          {stageView === 'tree' ? (
            <div className="relative px-4 pb-6">
              <GrowingTree3D progressPct={liveProgressPct} isDark={theme === 'dark'} />
              <p className="text-center text-xs text-muted mt-3">
                Drag to rotate · Log reading minutes to watch new branches & golden blossoms bloom.
              </p>
            </div>
          ) : (
            /* Serene Mountain-Path Summit View */
            <div
              className={`relative h-[400px] sm:h-[445px] mt-3 overflow-hidden bg-gradient-to-b ${
                theme === 'dark'
                  ? 'from-[#1B222C] via-[#1F2730] to-[#171D24]'
                  : 'from-[#DCE7F2] via-[#E9EEF4] to-[#C8D8E6]'
              }`}
            >
              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full">
                <defs>
                  <radialGradient id="summitGlow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="rgba(255,252,240,0.95)" />
                    <stop offset="55%" stopColor="rgba(255,244,214,0.45)" />
                    <stop offset="100%" stopColor="rgba(255,244,214,0)" />
                  </radialGradient>
                  <linearGradient id="mtnGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={theme === 'dark' ? '#364A5E' : '#96B0C6'} />
                    <stop offset="55%" stopColor={theme === 'dark' ? '#2B4248' : '#73A2A8'} />
                    <stop offset="100%" stopColor={theme === 'dark' ? '#1E2D3D' : '#3C5978'} />
                  </linearGradient>
                </defs>
                {/* Soft radial summit glow */}
                <circle cx="53" cy="18" r="20" fill="url(#summitGlow)" />
                <path
                  d="M0 100 Q26 62 39 36 Q50 15 53 15 Q58 15 70 36 Q84 62 100 100 Z"
                  fill="url(#mtnGrad)"
                />
                {/* Winding ascent path matching exact node centers */}
                <path
                  d="M46 100 Q54 92 50 86 Q31 76 35 69 Q48 61 49 53 Q49 44 41 37 Q44 26 53 19"
                  fill="none"
                  stroke="rgba(255,255,255,0.9)"
                  strokeWidth="3.2"
                  strokeLinecap="round"
                />
              </svg>

              {ASCENT_NODES.map(node => {
                const reached = liveProgressPct >= node.pct;
                return (
                  <div
                    key={node.label}
                    style={{ left: `${node.x}%`, top: `${node.y}%` }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center"
                  >
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-[11px] font-semibold shadow-book shrink-0 ${
                        reached ? 'bg-white text-[#1F232B] ring-4 ring-white/45' : 'bg-white/75 text-[#475263]'
                      }`}
                    >
                      {reached ? <Check size={14} /> : `${node.pct}%`}
                    </span>
                    <div
                      className={`absolute whitespace-nowrap px-2.5 py-1 rounded-lg bg-[#16202A]/55 backdrop-blur-sm ${
                        node.side === 'left' ? 'right-11 text-right' : 'left-11 text-left'
                      }`}
                    >
                      <span className="block text-[11px] font-semibold text-white leading-tight">{node.label}</span>
                      <span className="block text-[10px] text-white/80 leading-tight">{node.sub}</span>
                    </div>
                  </div>
                );
              })}

              <div className="absolute bottom-3 inset-x-0 text-center">
                <span className="px-4 py-1.5 rounded-full bg-black/30 backdrop-blur-sm text-xs font-medium text-white">
                  You are here · {liveProgressPct}% climbed
                </span>
              </div>
            </div>
          )}
        </section>

        {/* Timer, Alarm & Plan Controls Widget */}
        <aside className="rounded-3xl bg-pure shadow-soft p-6 space-y-5">
          {plans.length > 1 && (
            <select
              value={activePlan?.id || ''}
              onChange={e => setActiveId(e.target.value)}
              className="w-full h-9 px-3 rounded-full bg-sheet border border-rule/70 text-xs font-medium text-ink"
            >
              {plans.map(p => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          )}

          {loading ? (
            <div className="py-12 flex items-center justify-center gap-2 text-xs text-muted">
              <Loader2 size={15} className="animate-spin" /> Loading plan…
            </div>
          ) : activePlan ? (
            <>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-display text-xl text-ink leading-snug">{activePlan.title}</h3>
                  <p className="text-xs text-muted mt-0.5">
                    {activePlan.totalHoursLogged} / {activePlan.totalHoursTarget} hrs · {activePlan.streakDays}d streak
                  </p>
                </div>
                <button
                  onClick={() => handleDeletePlan(activePlan.id)}
                  aria-label="Delete plan"
                  className="btn-press w-8 h-8 rounded-full flex items-center justify-center text-muted hover:text-danger"
                >
                  <Trash2 size={14} />
                </button>
              </div>

              {/* Clean Live Timer Widget */}
              <div className="rounded-2xl bg-sheet p-5 text-center space-y-3">
                <p className="text-[11px] font-medium text-muted">
                  Daily goal: {activePlan.dailyTargetMinutes} min ({activePlan.startTime}–{activePlan.endTime})
                </p>
                <div className="font-mono text-4xl font-medium tracking-tight text-ink tabular-nums">
                  {formatTimer(sessionSec)}
                </div>
                <div className="flex items-center justify-center gap-2">
                  <button
                    onClick={() => setRunning(r => !r)}
                    className="btn-press h-10 px-5 rounded-full bg-primary text-primary-fg text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    {running ? <Pause size={14} /> : <Play size={14} />}
                    {running ? 'Pause' : 'Start timer'}
                  </button>
                  <button
                    onClick={() => handleLogSession()}
                    disabled={sessionSec === 0}
                    className="btn-press h-10 px-4 rounded-full bg-pine-soft text-pine text-xs font-medium disabled:opacity-40"
                  >
                    Save time
                  </button>
                  {sessionSec > 0 && (
                    <button
                      onClick={() => {
                        setRunning(false);
                        setSessionSec(0);
                      }}
                      aria-label="Reset timer"
                      className="btn-press w-9 h-9 rounded-full bg-pure flex items-center justify-center text-muted hover:text-ink"
                    >
                      <RotateCcw size={13} />
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-center gap-1.5 pt-1">
                  <button
                    onClick={() => handleLogSession(15 * 60)}
                    className="btn-press h-7 px-2.5 rounded-full bg-pure text-[11px] font-medium text-muted hover:text-ink"
                  >
                    +15 min
                  </button>
                  <button
                    onClick={() => handleLogSession(60 * 60)}
                    className="btn-press h-7 px-2.5 rounded-full bg-pure text-[11px] font-medium text-muted hover:text-ink"
                  >
                    +1 hr
                  </button>
                  <button
                    onClick={() => setTab('bible')}
                    className="btn-press h-7 px-2.5 rounded-full bg-accent-soft text-[11px] font-medium text-accent"
                  >
                    Open Bible
                  </button>
                </div>
              </div>

              {/* Daily Alarm & Mobile Calendar Widget */}
              <div className="rounded-2xl bg-sheet p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {activePlan.alarmEnabled ? <Bell size={15} className="text-accent" /> : <BellOff size={15} className="text-muted" />}
                    <span className="text-xs font-medium text-ink">
                      Daily alarm · {activePlan.startTime}
                    </span>
                  </div>
                  <button
                    onClick={handleToggleAlarm}
                    className={`btn-press h-7 px-3 rounded-full text-[11px] font-medium ${
                      activePlan.alarmEnabled ? 'bg-accent text-white' : 'bg-pure text-muted'
                    }`}
                  >
                    {activePlan.alarmEnabled ? 'Armed' : 'Off'}
                  </button>
                </div>

                <button
                  onClick={() => downloadAlarmIcs(activePlan)}
                  className="btn-press w-full h-9 rounded-full bg-pure text-xs font-medium text-ink inline-flex items-center justify-center gap-1.5 hover:bg-subtle shadow-soft"
                >
                  <CalendarPlus size={13} />
                  Add daily alarm to phone (.ics)
                </button>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted">Create your first plan above to grow your sanctuary tree.</p>
          )}
        </aside>
      </div>

      {/* Day-by-Day Checklist */}
      {activePlan && (
        <section className="rounded-3xl bg-pure shadow-soft p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl text-ink">Day-by-day checklist</h2>
            <span className="text-xs text-muted">
              {activePlan.completedDays.length} / {activePlan.days} days done
              {activePlan.chaptersPerDay ? ` · ~${activePlan.chaptersPerDay} ch/day` : ''}
            </span>
          </div>
          <div className="grid grid-cols-5 sm:grid-cols-10 md:grid-cols-12 gap-2">
            {Array.from({ length: Math.min(activePlan.days, 60) }, (_, i) => i + 1).map(day => {
              const done = activePlan.completedDays.includes(day);
              return (
                <button
                  key={day}
                  onClick={() => handleToggleDay(day)}
                  className={`btn-press h-9 rounded-xl text-xs font-medium transition-colors ${
                    done ? 'bg-pine text-white' : 'bg-sheet text-muted hover:text-ink hover:bg-subtle'
                  }`}
                >
                  D{day}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* English Ringtones & Calm Worship Songs (Downloadable .wav + Lyria 3.5 note) */}
      <section className="rounded-3xl bg-pure shadow-soft p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Music size={20} className="text-accent mt-1 shrink-0" />
            <div>
              <h2 className="font-display text-2xl text-ink">Alarm ringtones & English worship songs</h2>
              <p className="text-xs text-muted mt-1 max-w-2xl">
                {musicInfo || 'Synthesized locally via multi-voice Web Audio — preview or download as .wav for your mobile alarm.'}
              </p>
            </div>
          </div>
        </div>

        {/* Lyria 3.5 Studio Composer (Gemini v1beta) */}
        <form onSubmit={handleGenerateLyria} className="rounded-2xl bg-sheet p-4 sm:p-5 space-y-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-scripture text-lg text-ink">Create peaceful BGM or worship song (Lyria 3.5)</h3>
              <p className="text-[11px] text-muted mt-0.5">
                {lyriaReady
                  ? 'Lyria 3.5 live key detected on server — ready to compose.'
                  : 'Server endpoint ready for Gemini v1beta lyria-3.5. Add paid GEMINI_API_KEY in backend/.env to enable live generation.'}
              </p>
            </div>
            <div className="flex gap-1 p-1 rounded-full bg-pure">
              {(['instrumental', 'song'] as const).map(s => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setLyriaStyle(s)}
                  className={`btn-press h-7 px-3 rounded-full text-[11px] font-medium capitalize ${
                    lyriaStyle === s ? 'bg-primary text-primary-fg' : 'text-muted hover:text-ink'
                  }`}
                >
                  {s === 'instrumental' ? 'Peaceful BGM' : 'English song'}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {[
              { title: 'Dawn Felt Piano', prompt: 'Warm felt piano solo, slow breathing silence, peaceful early morning prayer BGM' },
              { title: 'Psalm 23 Harp & Strings', prompt: 'Gentle acoustic harp arpeggios over soft sustained strings evoking still waters and rest' },
              { title: 'Evening Rain Sanctuary', prompt: 'Soft warm cello and distant piano chords with subtle gentle rainfall atmosphere for Scripture reading' },
              { title: 'Walk in Grace (Chorus)', prompt: 'Gentle English acoustic worship chorus about trusting God each day with simple reverent vocals' }
            ].map(preset => (
              <button
                key={preset.title}
                type="button"
                onClick={() => {
                  setLyriaTitle(preset.title);
                  setLyriaPrompt(preset.prompt);
                  setLyriaStyle(preset.title.includes('Chorus') ? 'song' : 'instrumental');
                }}
                className="btn-press h-7 px-3 rounded-full bg-pure text-[11px] text-muted hover:text-ink"
              >
                {preset.title}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[200px_minmax(0,1fr)_auto] gap-2.5">
            <input
              type="text"
              value={lyriaTitle}
              onChange={e => setLyriaTitle(e.target.value)}
              placeholder="Track title"
              className="h-10 px-3.5 rounded-full bg-pure border border-rule/70 text-xs text-ink"
            />
            <input
              type="text"
              value={lyriaPrompt}
              onChange={e => setLyriaPrompt(e.target.value)}
              placeholder="Describe calm mood, instruments, or English verse…"
              className="h-10 px-4 rounded-full bg-pure border border-rule/70 text-xs text-ink"
            />
            <button
              type="submit"
              disabled={lyriaGenerating}
              className="btn-press h-10 px-5 rounded-full bg-primary text-primary-fg text-xs font-medium inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {lyriaGenerating && <Loader2 size={13} className="animate-spin" />}
              Compose with Lyria 3.5
            </button>
          </div>

          {lyriaError && (
            <p className="text-xs text-accent bg-pure rounded-xl px-3.5 py-2.5 leading-relaxed">
              {lyriaError}
            </p>
          )}

          {lyriaTracks.length > 0 && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {lyriaTracks.map(t => (
                <div key={t.id} className="rounded-xl bg-pure p-3.5 space-y-2 shadow-soft">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-ink truncate">{t.title}</span>
                    <span className="text-accent shrink-0">Lyria 3.5</span>
                  </div>
                  <audio controls src={mediaUrl(t.url)} className="w-full h-8" preload="metadata" />
                </div>
              ))}
            </div>
          )}
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {AUDIO_TRACKS.map(track => {
            const isPlaying = playingTrackId === track.id;
            const isSelectedRing = activePlan?.ringtoneId === track.id;
            return (
              <div key={track.id} className="rounded-2xl bg-sheet p-4 space-y-3 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-medium text-accent uppercase">{track.kind}</span>
                    <span className="font-mono text-muted">{track.durationSec}s</span>
                  </div>
                  <h3 className="font-scripture text-lg text-ink mt-1">{track.title}</h3>
                  <p className="text-xs text-muted mt-0.5">{track.mood}</p>
                  {track.lyrics && (
                    <p className="mt-2.5 text-[11px] text-ink/75 italic whitespace-pre-line leading-relaxed border-l-2 border-rule pl-2.5">
                      {track.lyrics}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    onClick={() => togglePlayTrack(track)}
                    className="btn-press h-8 px-3 rounded-full bg-primary text-primary-fg text-xs font-medium inline-flex items-center gap-1.5"
                  >
                    {isPlaying ? <Square size={11} /> : <Volume2 size={12} />}
                    {isPlaying ? 'Stop' : 'Play'}
                  </button>
                  <button
                    onClick={() => downloadTrackWav(track).then(() => notify(`Downloaded ${track.title}.wav`))}
                    className="btn-press h-8 px-3 rounded-full bg-pure text-xs font-medium text-ink inline-flex items-center gap-1 shadow-soft"
                  >
                    <Download size={12} />
                    .wav
                  </button>
                  {activePlan && track.kind === 'ringtone' && (
                    <button
                      onClick={() =>
                        api.updatePlanLog(activePlan.id, { ringtoneId: track.id }).then(updated => {
                          setPlans(prev => prev.map(p => (p.id === updated.id ? updated : p)));
                          notify(`Alarm tone set to ${track.title}`);
                        })
                      }
                      className={`btn-press h-8 px-3 rounded-full text-xs font-medium ${
                        isSelectedRing ? 'bg-pine text-white' : 'bg-pure text-muted hover:text-ink'
                      }`}
                    >
                      {isSelectedRing ? 'Selected' : 'Use tone'}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* In-App Alarm Ringing Dialog */}
      <AnimatePresence>
        {ringingModal && activePlan && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-ink/40 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <div className="w-full max-w-sm rounded-3xl bg-pure p-7 text-center shadow-book space-y-4">
              <Bell size={28} className="mx-auto text-accent" />
              <h3 className="font-display text-2xl text-ink">Time to read Scripture</h3>
              <p className="text-sm text-muted">
                {activePlan.title} · {activePlan.startTime}–{activePlan.endTime}
              </p>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  onClick={() => {
                    stopAudio();
                    setRingingModal(false);
                    setRunning(true);
                  }}
                  className="btn-press h-10 px-5 rounded-full bg-primary text-primary-fg text-sm font-medium"
                >
                  Start reading
                </button>
                <button
                  onClick={() => {
                    stopAudio();
                    setRingingModal(false);
                  }}
                  className="btn-press h-10 px-4 rounded-full bg-sheet text-sm font-medium text-muted hover:text-ink"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
