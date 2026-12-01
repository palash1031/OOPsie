// Sound effects, synthesized with Web Audio so there are no audio files to load.
// Nothing plays (and no AudioContext is created) until the player has interacted
// with the page, so the console never shows an autoplay warning.
import { kvGet, kvSet } from './store';

let ctx: AudioContext | null = null;
let enabled = true;
const listeners = new Set<(on: boolean) => void>();

export async function initSound(): Promise<void> {
  const settings = await kvGet<{ sound?: boolean }>('settings');
  enabled = settings?.sound ?? true;
  listeners.forEach((listener) => listener(enabled));
}

export const soundEnabled = () => enabled;

export function onSoundChange(listener: (on: boolean) => void): void {
  listeners.add(listener);
}

export async function setSoundEnabled(on: boolean): Promise<void> {
  enabled = on;
  listeners.forEach((listener) => listener(on));
  const settings = (await kvGet<Record<string, unknown>>('settings')) ?? {};
  await kvSet('settings', { ...settings, sound: on });
}

function audio(): AudioContext | null {
  if (!enabled) return null;
  if (!navigator.userActivation?.hasBeenActive) return null;
  ctx ??= new AudioContext();
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function tone(a: AudioContext, o: { at?: number; dur: number; freq: number; to?: number; type?: OscillatorType; gain?: number; attack?: number }) {
  const start = a.currentTime + (o.at ?? 0);
  const osc = a.createOscillator();
  const amp = a.createGain();
  osc.type = o.type ?? 'square';
  osc.frequency.setValueAtTime(o.freq, start);
  if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, start + o.dur);
  const peak = o.gain ?? 0.08;
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(peak, start + (o.attack ?? 0.008));
  amp.gain.exponentialRampToValueAtTime(0.0001, start + o.dur);
  osc.connect(amp).connect(a.destination);
  osc.start(start);
  osc.stop(start + o.dur + 0.02);
}

function noise(a: AudioContext, o: { at?: number; dur: number; gain?: number; from: number; to: number }) {
  const start = a.currentTime + (o.at ?? 0);
  const buffer = a.createBuffer(1, Math.ceil(a.sampleRate * o.dur), a.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = a.createBufferSource();
  source.buffer = buffer;
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(o.from, start);
  filter.frequency.exponentialRampToValueAtTime(o.to, start + o.dur);
  const amp = a.createGain();
  amp.gain.setValueAtTime(o.gain ?? 0.12, start);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + o.dur);
  source.connect(filter).connect(amp).connect(a.destination);
  source.start(start);
}

function quack(a: AudioContext, at: number) {
  const start = a.currentTime + at;
  const osc = a.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(320, start);
  osc.frequency.exponentialRampToValueAtTime(190, start + 0.13);
  const filter = a.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1100;
  filter.Q.value = 3;
  const amp = a.createGain();
  amp.gain.setValueAtTime(0.0001, start);
  amp.gain.exponentialRampToValueAtTime(0.35, start + 0.015);
  amp.gain.exponentialRampToValueAtTime(0.0001, start + 0.15);
  osc.connect(filter).connect(amp).connect(a.destination);
  osc.start(start);
  osc.stop(start + 0.17);
}

const SOUNDS = {
  tap: (a: AudioContext) => tone(a, { dur: 0.05, freq: 1300, gain: 0.04 }),
  page: (a: AudioContext) => {
    for (const at of [0, 0.32]) {
      tone(a, { at, dur: 0.11, freq: 1046, type: 'triangle', gain: 0.12 });
      tone(a, { at: at + 0.13, dur: 0.11, freq: 1568, type: 'triangle', gain: 0.12 });
    }
  },
  klaxon: (a: AudioContext) => {
    for (let i = 0; i < 3; i++) tone(a, { at: i * 0.62, dur: 0.55, freq: 330, to: 520, type: 'sawtooth', gain: 0.07, attack: 0.04 });
  },
  copy: (a: AudioContext) => {
    tone(a, { dur: 0.08, freq: 660, type: 'square', gain: 0.06 });
    tone(a, { at: 0.08, dur: 0.12, freq: 990, type: 'square', gain: 0.06 });
  },
  heal: (a: AudioContext) => {
    [523, 659, 784, 1047].forEach((freq, i) => tone(a, { at: i * 0.08, dur: 0.22, freq, type: 'triangle', gain: 0.1 }));
  },
  quack: (a: AudioContext) => {
    quack(a, 0);
    quack(a, 0.19);
  },
  save: (a: AudioContext) => {
    tone(a, { dur: 0.04, freq: 1800, gain: 0.04 });
    noise(a, { at: 0.03, dur: 0.25, from: 600, to: 3200, gain: 0.06 });
  },
  deploy: (a: AudioContext) => {
    noise(a, { dur: 0.9, from: 200, to: 4000, gain: 0.08 });
    tone(a, { at: 0.1, dur: 0.8, freq: 110, to: 440, type: 'sawtooth', gain: 0.03, attack: 0.2 });
  },
  pass: (a: AudioContext) => tone(a, { dur: 0.1, freq: 1318, type: 'triangle', gain: 0.1 }),
  fail: (a: AudioContext) => tone(a, { dur: 0.22, freq: 150, type: 'square', gain: 0.07 }),
  stamp: (a: AudioContext) => {
    tone(a, { dur: 0.18, freq: 120, to: 45, type: 'sine', gain: 0.5 });
    noise(a, { dur: 0.08, from: 2500, to: 800, gain: 0.15 });
  },
  fanfare: (a: AudioContext) => {
    [523, 659, 784].forEach((freq, i) => tone(a, { at: i * 0.1, dur: 0.14, freq, type: 'square', gain: 0.05 }));
    tone(a, { at: 0.32, dur: 0.5, freq: 1047, type: 'square', gain: 0.05 });
  },
};

export type SoundName = keyof typeof SOUNDS;

export function play(name: SoundName): void {
  try {
    const a = audio();
    if (a) SOUNDS[name](a);
  } catch {
    // never let a sound effect break the game
  }
}
