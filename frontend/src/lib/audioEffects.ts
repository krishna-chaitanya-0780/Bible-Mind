// Pre-generated Bible Mind audio engine:
// Seamless stereo ambient BGMs + crisp low-latency tactile UI sound effects (all bundled in /public/audio/).

export interface BgmTrack {
  id: string;
  title: string;
  mood: string;
  src: string;
  durationLabel: string;
}

export const BGM_TRACKS: BgmTrack[] = [
  {
    id: 'still-waters',
    title: 'Still Waters',
    mood: 'Felt piano & warm pad',
    src: '/audio/bgm-still-waters.wav',
    durationLabel: 'Loop'
  },
  {
    id: 'morning-grace',
    title: 'Morning Grace',
    mood: 'Gentle harp arpeggios',
    src: '/audio/bgm-morning-grace.wav',
    durationLabel: 'Loop'
  },
  {
    id: 'quiet-sanctuary',
    title: 'Quiet Sanctuary',
    mood: 'Chapel pad & distant bells',
    src: '/audio/bgm-quiet-sanctuary.wav',
    durationLabel: 'Loop'
  },
  {
    id: 'evening-rest',
    title: 'Evening Rest',
    mood: 'Soft rain & night piano',
    src: '/audio/bgm-evening-rest.wav',
    durationLabel: 'Loop'
  }
];

export const BUNDLED_ALARM = {
  id: 'alarm-dawn',
  title: 'Dawn Sanctuary Chimes',
  mood: 'Gentle bell & felt-piano alarm',
  src: '/audio/alarm-dawn.wav'
};

type SfxName =
  | 'click'
  | 'tab'
  | 'pageTurn'
  | 'save'
  | 'intro'
  | 'sessionStart'
  | 'sessionEnd';

const SFX_URLS: Record<SfxName, string> = {
  click: '/audio/ui-click.wav',
  tab: '/audio/ui-tab.wav',
  pageTurn: '/audio/page-turn.wav',
  save: '/audio/save-chime.wav',
  intro: '/audio/intro-sanctuary.wav',
  sessionStart: '/audio/session-start.wav',
  sessionEnd: '/audio/session-end.wav'
};

const SFX_VOLUMES: Record<SfxName, number> = {
  click: 0.28,
  tab: 0.34,
  pageTurn: 0.55,
  save: 0.48,
  intro: 0.45,
  sessionStart: 0.58,
  sessionEnd: 0.6
};

const SFX_PREF_KEY = 'bm_sfx_enabled';
const BGM_TRACK_KEY = 'bm_bgm_track';
const BGM_VOL_KEY = 'bm_bgm_volume';

let sfxEnabled = true;
let bgmVolume = 0.38;
let selectedBgmId = BGM_TRACKS[0].id;
let bgmEl: HTMLAudioElement | null = null;
let alarmEl: HTMLAudioElement | null = null;
let fadeTimer: number | null = null;
let globalListenerInstalled = false;
const sfxPool = new Map<SfxName, HTMLAudioElement>();
const listeners = new Set<() => void>();

try {
  const s = localStorage.getItem(SFX_PREF_KEY);
  if (s === '0') sfxEnabled = false;
  const v = localStorage.getItem(BGM_VOL_KEY);
  if (v) {
    const n = parseFloat(v);
    if (!Number.isNaN(n) && n >= 0 && n <= 1) bgmVolume = n;
  }
  const t = localStorage.getItem(BGM_TRACK_KEY);
  if (t && BGM_TRACKS.some(b => b.id === t)) selectedBgmId = t;
} catch {}

function emit() {
  listeners.forEach(fn => {
    try {
      fn();
    } catch {}
  });
}

export function subscribeAudioState(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getAudioState() {
  return {
    sfxEnabled,
    bgmPlaying: Boolean(bgmEl && !bgmEl.paused),
    bgmTrackId: selectedBgmId,
    bgmVolume
  };
}

export function setSfxEnabled(next: boolean): void {
  sfxEnabled = next;
  try {
    localStorage.setItem(SFX_PREF_KEY, next ? '1' : '0');
  } catch {}
  emit();
}

export function setBgmVolume(vol: number): void {
  bgmVolume = Math.max(0, Math.min(1, vol));
  if (bgmEl && !fadeTimer) bgmEl.volume = bgmVolume;
  try {
    localStorage.setItem(BGM_VOL_KEY, String(bgmVolume));
  } catch {}
  emit();
}

function getSfx(name: SfxName): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  let el = sfxPool.get(name);
  if (!el) {
    el = new Audio(SFX_URLS[name]);
    el.preload = 'auto';
    sfxPool.set(name, el);
  }
  return el;
}

export function playSfx(name: SfxName): void {
  if (!sfxEnabled) return;
  const el = getSfx(name);
  if (!el) return;
  try {
    el.currentTime = 0;
    el.volume = SFX_VOLUMES[name];
    const p = el.play();
    if (p && typeof p.catch === 'function') p.catch(() => {});
  } catch {}
}

export const playClickSfx = () => playSfx('click');
export const playTabSfx = () => playSfx('tab');
export const playPageTurnSfx = () => playSfx('pageTurn');
export const playSaveSfx = () => playSfx('save');
export const playIntroSfx = () => playSfx('intro');
export const playSessionStartSfx = () => playSfx('sessionStart');
export const playSessionEndSfx = () => playSfx('sessionEnd');

function clearFade() {
  if (fadeTimer !== null) {
    window.clearInterval(fadeTimer);
    fadeTimer = null;
  }
}

export function playBgm(trackId?: string): void {
  const id = trackId || selectedBgmId;
  const track = BGM_TRACKS.find(t => t.id === id) || BGM_TRACKS[0];
  selectedBgmId = track.id;
  try {
    localStorage.setItem(BGM_TRACK_KEY, track.id);
  } catch {}

  if (!bgmEl) {
    bgmEl = new Audio(track.src);
    bgmEl.loop = true;
    bgmEl.preload = 'auto';
  } else if (!bgmEl.src.endsWith(track.src)) {
    bgmEl.src = track.src;
    bgmEl.loop = true;
  }

  clearFade();
  bgmEl.volume = 0.01;
  bgmEl
    .play()
    .then(() => {
      emit();
      const target = bgmVolume;
      const step = Math.max(0.02, target / 18);
      fadeTimer = window.setInterval(() => {
        if (!bgmEl) {
          clearFade();
          return;
        }
        const next = Math.min(target, bgmEl.volume + step);
        bgmEl.volume = next;
        if (next >= target - 0.005) {
          bgmEl.volume = target;
          clearFade();
        }
      }, 45);
    })
    .catch(() => {
      emit();
    });
}

export function stopBgm(): void {
  if (!bgmEl || bgmEl.paused) {
    emit();
    return;
  }
  clearFade();
  const step = Math.max(0.02, bgmEl.volume / 12);
  fadeTimer = window.setInterval(() => {
    if (!bgmEl) {
      clearFade();
      emit();
      return;
    }
    const next = Math.max(0, bgmEl.volume - step);
    bgmEl.volume = next;
    if (next <= 0.01) {
      bgmEl.pause();
      bgmEl.volume = bgmVolume;
      clearFade();
      emit();
    }
  }, 40);
}

export function toggleBgm(trackId?: string): void {
  if (trackId && trackId !== selectedBgmId) {
    playBgm(trackId);
    return;
  }
  if (bgmEl && !bgmEl.paused) stopBgm();
  else playBgm(selectedBgmId);
}

export function playAlarmLoop(): void {
  stopAlarmLoop();
  if (typeof Audio === 'undefined') return;
  alarmEl = new Audio(BUNDLED_ALARM.src);
  alarmEl.loop = true;
  alarmEl.volume = 0.65;
  alarmEl.play().catch(() => {});
}

export function stopAlarmLoop(): void {
  if (alarmEl) {
    try {
      alarmEl.pause();
      alarmEl.currentTime = 0;
    } catch {}
    alarmEl = null;
  }
}

export function downloadAudioAsset(src: string, filename: string): void {
  const a = document.createElement('a');
  a.href = src;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

/**
 * Single passive global click handler — gives every button tactile warmth
 * without duplicating SFX hooks across components.
 */
export function initGlobalButtonSfx(): () => void {
  if (globalListenerInstalled || typeof document === 'undefined') {
    return () => {};
  }
  globalListenerInstalled = true;

  // Warm up tiny SFX files right after first interaction
  const onPointerDown = (e: PointerEvent) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;
    const btn = target.closest('button, [role="button"], [role="tab"]') as HTMLElement | null;
    if (!btn) return;
    if (btn.hasAttribute('disabled') || btn.dataset.noSfx !== undefined) return;
    playClickSfx();
  };

  document.addEventListener('pointerdown', onPointerDown, { passive: true });
  return () => {
    document.removeEventListener('pointerdown', onPointerDown);
    globalListenerInstalled = false;
  };
}
