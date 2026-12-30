// Multi-voice Web Audio synthesizer for calm English worship ringtones & ambient songs.
// Also exports real downloadable 16-bit PCM .wav files for mobile alarm setup.

export interface AudioTrack {
  id: string;
  title: string;
  kind: 'ringtone' | 'song';
  tempoBpm: number;
  durationSec: number;
  mood: string;
  lyrics?: string;
  notes: Array<{ freq: number; beat: number; dur: number; amp: number; voice: 'bell' | 'piano' | 'harp' | 'pad' }>;
}

const NOTE: Record<string, number> = {
  C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, G3: 196.0, A3: 220.0, B3: 246.94,
  C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392.0, A4: 440.0, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880.0
};

function buildTrack(
  id: string,
  title: string,
  kind: 'ringtone' | 'song',
  tempoBpm: number,
  mood: string,
  sequence: Array<[string[], number, number, 'bell' | 'piano' | 'harp' | 'pad', number]>,
  lyrics?: string
): AudioTrack {
  const notes: AudioTrack['notes'] = [];
  let maxEndBeat = 0;
  for (const [keys, beat, dur, voice, amp] of sequence) {
    for (const k of keys) {
      const f = NOTE[k];
      if (!f) continue;
      notes.push({ freq: f, beat, dur, amp, voice });
    }
    if (beat + dur > maxEndBeat) maxEndBeat = beat + dur;
  }
  return {
    id,
    title,
    kind,
    tempoBpm,
    durationSec: Math.ceil((maxEndBeat * 60) / tempoBpm + 1.5),
    mood,
    lyrics,
    notes
  };
}

export const AUDIO_TRACKS: AudioTrack[] = [
  buildTrack(
    'morning-grace',
    'Morning Grace Chimes',
    'ringtone',
    76,
    'Gentle bell wake-up for early Bible reading',
    [
      [['C3', 'G3'], 0, 4, 'pad', 0.14],
      [['E4'], 0, 2, 'bell', 0.24],
      [['G4'], 1, 2, 'bell', 0.22],
      [['C5'], 2, 2.5, 'bell', 0.26],
      [['A3', 'E3'], 4, 4, 'pad', 0.14],
      [['B4'], 4, 2, 'bell', 0.22],
      [['A4'], 5, 2, 'bell', 0.2],
      [['E4'], 6, 2.5, 'bell', 0.22],
      [['F3', 'C4'], 8, 4, 'pad', 0.14],
      [['G4'], 8, 2, 'bell', 0.22],
      [['A4'], 9, 2, 'bell', 0.22],
      [['C5'], 10, 3, 'bell', 0.25],
      [['G3', 'D4'], 12, 4, 'pad', 0.13],
      [['B4', 'G4'], 12, 4, 'harp', 0.2]
    ]
  ),
  buildTrack(
    'psalm-of-dawn',
    'Psalm of Dawn (Felt Piano)',
    'ringtone',
    68,
    'Warm felt-piano chords for quiet prayer alarms',
    [
      [['F3', 'C4', 'A4'], 0, 4, 'piano', 0.22],
      [['G4'], 1.5, 1.5, 'piano', 0.18],
      [['A4'], 3, 2, 'piano', 0.2],
      [['C3', 'G3', 'E4'], 4, 4, 'piano', 0.22],
      [['D4'], 5.5, 1.5, 'piano', 0.17],
      [['E4'], 7, 2, 'piano', 0.19],
      [['D3', 'A3', 'F4'], 8, 4, 'piano', 0.2],
      [['G4'], 9.5, 2, 'piano', 0.18],
      [['C3', 'G3', 'E4', 'C5'], 12, 4.5, 'piano', 0.22]
    ]
  ),
  buildTrack(
    'still-waters',
    'Still Waters Harp',
    'ringtone',
    82,
    'Flowing harp arpeggio evoking Psalm 23',
    [
      [['G3'], 0, 3, 'harp', 0.2], [['B3'], 0.5, 3, 'harp', 0.18], [['D4'], 1, 3, 'harp', 0.2],
      [['G4'], 1.5, 3, 'harp', 0.2], [['B4'], 2, 3, 'harp', 0.19], [['D5'], 2.5, 3, 'harp', 0.2],
      [['E3'], 4, 3, 'harp', 0.2], [['G3'], 4.5, 3, 'harp', 0.18], [['B3'], 5, 3, 'harp', 0.2],
      [['E4'], 5.5, 3, 'harp', 0.2], [['G4'], 6, 3, 'harp', 0.19], [['B4'], 6.5, 3, 'harp', 0.2],
      [['C3'], 8, 3, 'harp', 0.2], [['E3'], 8.5, 3, 'harp', 0.18], [['G3'], 9, 3, 'harp', 0.2],
      [['C4'], 9.5, 3, 'harp', 0.2], [['E4'], 10, 3.5, 'harp', 0.22],
      [['G3', 'B3', 'D4', 'G4'], 12, 4, 'pad', 0.16]
    ]
  ),
  buildTrack(
    'sanctuary-bells',
    'Sanctuary Bells',
    'ringtone',
    64,
    'Soft distant chapel chimes — unhurried start',
    [
      [['D4', 'A4'], 0, 3.5, 'bell', 0.24],
      [['F4', 'C5'], 3, 3.5, 'bell', 0.22],
      [['G4', 'D5'], 6, 3.5, 'bell', 0.22],
      [['A4', 'E5'], 9, 4.5, 'bell', 0.24]
    ]
  ),
  buildTrack(
    'song-still-before-you',
    'Still Before You (English)',
    'song',
    66,
    'Calm devotional song melody & chorus',
    [
      [['C3', 'G3'], 0, 8, 'pad', 0.15],
      [['E4'], 0, 2, 'piano', 0.24], [['G4'], 2, 2, 'piano', 0.22], [['A4'], 4, 2, 'piano', 0.24], [['G4'], 6, 2, 'piano', 0.22],
      [['F3', 'C4'], 8, 8, 'pad', 0.15],
      [['F4'], 8, 2, 'piano', 0.23], [['A4'], 10, 2, 'piano', 0.24], [['C5'], 12, 2.5, 'harp', 0.24], [['A4'], 14, 2, 'piano', 0.2],
      [['A3', 'E4'], 16, 8, 'pad', 0.15],
      [['G4'], 16, 2, 'bell', 0.19], [['E4'], 18, 2, 'piano', 0.22], [['D4'], 20, 2, 'piano', 0.22], [['E4'], 22, 2, 'piano', 0.2],
      [['G3', 'D4'], 24, 8, 'pad', 0.15],
      [['C4', 'E4', 'G4'], 24, 4, 'harp', 0.22], [['D4', 'G4', 'B4'], 28, 4, 'harp', 0.22],
      [['C3', 'G3', 'C4', 'E4'], 32, 6, 'piano', 0.24]
    ],
    'In the quiet morning light,\nBefore the hurry fills the day,\nI open up Your living Word\nAnd listen as I pray.\n\nKeep me rooted, calm and near,\nSteady like a tree by streams,\nEvery whisper of Your grace\nIs deeper than my dreams.'
  ),
  buildTrack(
    'song-light-on-path',
    'Light on My Path (English)',
    'song',
    72,
    'Peaceful Scripture reflection track (Psalm 119:105)',
    [
      [['G3', 'D4'], 0, 8, 'pad', 0.14],
      [['B4'], 0, 1.5, 'harp', 0.22], [['D5'], 1.5, 1.5, 'harp', 0.22], [['G4'], 3, 2.5, 'piano', 0.22],
      [['A4'], 5.5, 2.5, 'piano', 0.22],
      [['E3', 'B3'], 8, 8, 'pad', 0.14],
      [['G4'], 8, 2, 'piano', 0.22], [['F4'], 10, 2, 'piano', 0.2], [['E4'], 12, 4, 'bell', 0.2],
      [['C3', 'G3'], 16, 8, 'pad', 0.14],
      [['E4'], 16, 2, 'harp', 0.22], [['G4'], 18, 2, 'harp', 0.22], [['C5'], 20, 4, 'piano', 0.22],
      [['G3', 'B3', 'D4'], 24, 8, 'piano', 0.22]
    ],
    'Your Word is a lamp unto my feet,\nA gentle light across the stone,\nNot ten miles out, just one clear step,\nAnd I am never walking alone.'
  ),
  buildTrack(
    'song-everlasting-arms',
    'Everlasting Arms (English)',
    'song',
    62,
    'Night-reading sanctuary instrumental & hymn words',
    [
      [['D3', 'A3'], 0, 8, 'pad', 0.14],
      [['F4'], 0, 3, 'piano', 0.22], [['A4'], 3, 2, 'piano', 0.21], [['D5'], 5, 3, 'bell', 0.18],
      [['B3', 'F4'], 8, 8, 'pad', 0.13],
      [['D4'], 8, 3, 'piano', 0.22], [['G4'], 11, 2, 'harp', 0.2], [['A4'], 13, 3, 'piano', 0.2],
      [['G3', 'D4'], 16, 8, 'pad', 0.14],
      [['B4'], 16, 3, 'harp', 0.2], [['A4'], 19, 2, 'piano', 0.2], [['F4'], 21, 3, 'piano', 0.22],
      [['D3', 'A3', 'D4', 'F4'], 24, 6, 'pad', 0.16]
    ],
    'When night grows still and doubts arrive,\nYour promise holds my resting heart;\nBeneath me everlasting arms,\nWhere peace and mercy never part.'
  )
];

function scheduleVoice(
  ctx: BaseAudioContext,
  dest: AudioNode,
  freq: number,
  startTime: number,
  dur: number,
  amp: number,
  voice: 'bell' | 'piano' | 'harp' | 'pad'
) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, startTime);

  if (voice === 'bell') {
    osc.type = 'sine';
    const harmonic = ctx.createOscillator();
    const hGain = ctx.createGain();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(freq * 2.0, startTime);
    hGain.gain.setValueAtTime(amp * 0.22, startTime);
    hGain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * 0.65);
    harmonic.connect(hGain).connect(dest);
    harmonic.start(startTime);
    harmonic.stop(startTime + dur + 0.2);

    gain.gain.linearRampToValueAtTime(amp, startTime + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
  } else if (voice === 'piano') {
    osc.type = 'triangle';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(freq * 4.5, 2400), startTime);
    filter.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.4, 380), startTime + dur);
    osc.connect(filter).connect(gain).connect(dest);
    gain.gain.linearRampToValueAtTime(amp, startTime + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
    osc.frequency.setValueAtTime(freq, startTime);
    osc.start(startTime);
    osc.stop(startTime + dur + 0.15);
    return;
  } else if (voice === 'harp') {
    osc.type = 'sine';
    gain.gain.linearRampToValueAtTime(amp, startTime + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur * 0.9);
  } else {
    osc.type = 'sine';
    gain.gain.linearRampToValueAtTime(amp, startTime + 0.45);
    gain.gain.linearRampToValueAtTime(amp * 0.72, startTime + Math.max(dur - 0.5, 0.5));
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + dur);
  }

  osc.frequency.setValueAtTime(freq, startTime);
  osc.connect(gain).connect(dest);
  osc.start(startTime);
  osc.stop(startTime + dur + 0.2);
}

let activeCtx: AudioContext | null = null;
let stopTimer: number | null = null;

export function stopAudio() {
  if (stopTimer) {
    window.clearTimeout(stopTimer);
    stopTimer = null;
  }
  if (activeCtx) {
    activeCtx.close().catch(() => {});
    activeCtx = null;
  }
}

export function playTrack(track: AudioTrack, onEnded?: () => void): void {
  stopAudio();
  const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AudioCtx();
  activeCtx = ctx;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.55, ctx.currentTime);
  master.connect(ctx.destination);

  const beatSec = 60 / track.tempoBpm;
  for (const n of track.notes) {
    scheduleVoice(ctx, master, n.freq, ctx.currentTime + 0.06 + n.beat * beatSec, n.dur * beatSec, n.amp, n.voice);
  }

  stopTimer = window.setTimeout(() => {
    stopAudio();
    onEnded?.();
  }, track.durationSec * 1000);
}

function encodeWav(buffer: AudioBuffer): Blob {
  const numChannels = 1;
  const sampleRate = buffer.sampleRate;
  const data = buffer.getChannelData(0);
  const bytesPerSample = 2;
  const blockAlign = numChannels * bytesPerSample;
  const out = new ArrayBuffer(44 + data.length * bytesPerSample);
  const view = new DataView(out);
  const writeStr = (off: number, s: string) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + data.length * bytesPerSample, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, data.length * bytesPerSample, true);

  let offset = 44;
  for (let i = 0; i < data.length; i++) {
    const s = Math.max(-1, Math.min(1, data[i]));
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    offset += 2;
  }
  return new Blob([out], { type: 'audio/wav' });
}

export async function downloadTrackWav(track: AudioTrack): Promise<void> {
  const sampleRate = 44100;
  const totalSamples = Math.ceil(sampleRate * track.durationSec);
  const offline = new OfflineAudioContext(1, totalSamples, sampleRate);
  const master = offline.createGain();
  master.gain.setValueAtTime(0.65, 0);
  master.connect(offline.destination);

  const beatSec = 60 / track.tempoBpm;
  for (const n of track.notes) {
    scheduleVoice(offline, master, n.freq, 0.05 + n.beat * beatSec, n.dur * beatSec, n.amp, n.voice);
  }
  const rendered = await offline.startRendering();
  const blob = encodeWav(rendered);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${track.id}.wav`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
