import { useSyncExternalStore } from 'react';
import type { CardId } from './data/cards';

/* Every sound is made here from simple waves, so there are no files to load. */

export type SoundLevel = 'off' | 'quiet' | 'normal';
const VOLUME: Record<SoundLevel, number> = { off: 0, quiet: 0.35, normal: 1 };
const KEY = 'wizards-gamble-sound';

let level: SoundLevel = 'normal';
try {
  const saved = localStorage.getItem(KEY);
  if (saved === 'off' || saved === 'quiet') level = saved;
} catch {
  // Storage is blocked. The choice lasts until the page closes.
}
const listeners = new Set<() => void>();

export function setSoundLevel(next: SoundLevel): void {
  level = next;
  if (master) master.gain.value = VOLUME[level];
  try { localStorage.setItem(KEY, next); } catch { /* As above. */ }
  listeners.forEach((listener) => listener());
  play('tap');
}
export const useSoundLevel = (): SoundLevel => useSyncExternalStore(
  (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  () => level
);

let context: AudioContext | null = null;
let master: GainNode | null = null;
let hiss: AudioBuffer | null = null;

// Browsers only allow sound after the first tap.
if (typeof window !== 'undefined') {
  const wake = () => {
    if (!context && 'AudioContext' in window) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = VOLUME[level];
      master.connect(context.destination);
      hiss = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = hiss.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    if (context && context.state !== 'running') context.resume().catch(() => {});
  };
  window.addEventListener('pointerdown', wake);
  window.addEventListener('keydown', wake);
}

function fade(start: number, length: number, volume: number): GainNode {
  const gain = context!.createGain();
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  gain.connect(master!);
  return gain;
}
/** A note that can slide from one pitch to another. Times are in seconds from now. */
function note(from: number, to: number, at: number, length: number, volume = 0.3, type: OscillatorType = 'square') {
  const start = context!.currentTime + at;
  const wave = context!.createOscillator();
  wave.type = type;
  wave.frequency.setValueAtTime(from, start);
  wave.frequency.exponentialRampToValueAtTime(to, start + length);
  wave.connect(fade(start, length, volume));
  wave.start(start);
  wave.stop(start + length + 0.02);
}
/** A burst of noise, from a rumble (low pitch) to a hiss (high pitch). */
function rush(from: number, to: number, at: number, length: number, volume = 0.4) {
  const start = context!.currentTime + at;
  const source = context!.createBufferSource();
  source.buffer = hiss;
  source.loop = true;
  const filter = context!.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, start);
  filter.frequency.exponentialRampToValueAtTime(to, start + length);
  source.connect(filter).connect(fade(start, length, volume));
  source.start(start, Math.random() * 0.5);
  source.stop(start + length + 0.02);
}
const tune = (pitches: readonly number[], gap: number, length: number, volume = 0.25, type: OscillatorType = 'square', at = 0) =>
  pitches.forEach((pitch, i) => note(pitch, pitch, at + i * gap, length, volume, type));

const CARD_SOUNDS: Record<CardId, () => void> = {
  'focus-1': () => tune([523, 659], 0.06, 0.12),
  'focus-2': () => tune([523, 659, 784], 0.06, 0.12),
  'focus-3': () => tune([523, 659, 784, 1047], 0.06, 0.14),
  'restraint-1': () => tune([523, 440], 0.07, 0.12, 0.25, 'triangle'),
  'restraint-2': () => tune([523, 440, 349], 0.07, 0.12, 0.25, 'triangle'),
  'restraint-3': () => tune([523, 440, 349, 262], 0.07, 0.14, 0.25, 'triangle'),
  'arcane-shield': () => { note(220, 880, 0, 0.35, 0.25, 'sine'); note(1320, 1760, 0.18, 0.35, 0.14, 'sine'); },
  constraint: () => { note(700, 180, 0, 0.22, 0.2); note(900, 900, 0.24, 0.06, 0.2); },
  discharge: () => { for (let i = 0; i < 5; i++) rush(3000 + 700 * (i % 2), 5000, i * 0.05, 0.04, 0.35); note(160, 320, 0, 0.3, 0.14, 'sawtooth'); },
  gamble: () => { note(2100, 2100, 0, 0.09, 0.16); note(2800, 2800, 0.08, 0.28, 0.16); },
  'arcane-blast': () => { note(1200, 200, 0, 0.22, 0.25, 'sawtooth'); rush(2500, 500, 0.02, 0.2, 0.25); },
  hex: () => { note(233, 220, 0, 0.5, 0.22, 'sawtooth'); note(330, 311, 0.06, 0.5, 0.16, 'sawtooth'); },
  enrage: () => { note(110, 82, 0, 0.16, 0.35, 'sawtooth'); note(147, 104, 0.17, 0.22, 0.35, 'sawtooth'); },
  fireball: () => { rush(300, 1800, 0, 0.4, 0.5); note(120, 260, 0, 0.35, 0.16, 'sawtooth'); }
};

const SOUNDS = {
  tap: () => note(660, 520, 0, 0.05, 0.14),
  card: (id: CardId) => CARD_SOUNDS[id](),
  roundStart: () => tune([392, 523], 0.09, 0.12, 0.2, 'triangle'),
  dieGrows: () => tune([196, 247, 311, 392], 0.06, 0.1, 0.22, 'sawtooth'),
  dieShrinks: () => tune([784, 659, 523, 440], 0.06, 0.08, 0.16),
  /** Bigger dice rattle lower. Two dice rattle twice as much. */
  roll: (sides: number, dice: number) => {
    if (sides === 2) { for (let i = 0; i < 7; i++) note(1900 + 200 * (i % 2), 2100, i * 0.12, 0.05, 0.1, 'triangle'); return; }
    for (let i = 0; i < 7 * dice; i++) rush(2600 - sides * 200 + Math.random() * 500, 900, (i * 0.13) / dice + Math.random() * 0.03, 0.045, 0.45);
  },
  land: (sides: number) => { rush(1500 - sides * 100, 300, 0, 0.09, 0.6); note(260 - sides * 15, 90, 0, 0.1, 0.3, 'triangle'); },
  /** Small dice: a clean, high tone. Large dice: a rough roar. */
  beam: (sides: number, power: number) => {
    const pitch = 200 + power * 45;
    note(pitch * 0.8, pitch, 0.08, 0.22, 0.2, sides <= 4 ? 'sine' : sides === 6 ? 'square' : 'sawtooth');
    if (sides === 2) note(pitch * 3, pitch * 3, 0.08, 0.2, 0.07, 'sine');
    if (sides === 8) rush(700, 1500, 0.08, 0.28, 0.4);
  },
  /** Trembling that gets faster and higher with the danger, from 0 to 1. */
  danger: (chance: number) => {
    const ticks = 3 + Math.round(chance * 7);
    for (let i = 0; i < ticks; i++) note(150 + chance * 260, 140 + chance * 240, (i * 0.5) / ticks, 0.03, 0.1 + chance * 0.14);
  },
  set: () => { note(392, 392, 0, 0.08, 0.25); note(588, 588, 0.09, 0.28, 0.25, 'triangle'); rush(400, 200, 0, 0.06, 0.4); },
  bust: () => { rush(1800, 90, 0, 0.6, 0.9); note(300, 40, 0, 0.5, 0.35, 'sawtooth'); rush(4500, 2500, 0.5, 0.5, 0.1); },
  hit: () => { rush(1000, 150, 0, 0.18, 0.7); note(330, 98, 0.02, 0.22, 0.3); },
  fireHit: () => { rush(400, 2600, 0, 0.16, 0.7); rush(1600, 120, 0.12, 0.55, 0.9); note(330, 70, 0.1, 0.4, 0.3, 'sawtooth'); },
  tie: () => { note(500, 1500, 0, 0.08, 0.3); rush(2000, 400, 0.03, 0.14, 0.4); },
  shrug: () => { note(330, 330, 0.05, 0.12, 0.25, 'triangle'); note(294, 262, 0.21, 0.24, 0.25, 'triangle'); },
  victory: () => { tune([523, 659, 784, 1047], 0.12, 0.14, 0.25); tune([784, 1047, 1319], 0.12, 0.2, 0.25, 'square', 0.56); tune([262, 330, 392], 0.24, 0.24, 0.2, 'triangle'); },
  defeat: () => { tune([392, 370, 349], 0.24, 0.22, 0.2, 'sawtooth'); note(330, 262, 0.72, 0.7, 0.2, 'sawtooth'); },
  duelTie: () => { tune([392, 392, 330], 0.2, 0.18, 0.2, 'triangle'); note(294, 262, 0.6, 0.4, 0.2, 'triangle'); },
  clock: () => note(1000, 1000, 0, 0.04, 0.16)
};
export type Sounds = typeof SOUNDS;

export function play<K extends keyof Sounds>(name: K, ...args: Parameters<Sounds[K]>): void {
  if (!context || context.state !== 'running' || level === 'off') return;
  (SOUNDS[name] as (...values: unknown[]) => void)(...args);
}
/** The same, after a wait in milliseconds. */
export const playLater = <K extends keyof Sounds>(wait: number, name: K, ...args: Parameters<Sounds[K]>) => setTimeout(() => play(name, ...args), wait);
