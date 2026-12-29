import { useSyncExternalStore } from 'react';
import { setVolumes } from './engine';

/** How loud things are. All GrayRose Creations games share this choice, so it only has to be made once. */
export type Level = 'off' | 'quiet' | 'normal';
export interface Levels { sound: Level; music: Level; isMuted: boolean }

const VOLUME: Record<Level, number> = { off: 0, quiet: 0.35, normal: 1 };
const KEY = 'grayrose-audio';
const isLevel = (value: unknown): value is Level => value === 'off' || value === 'quiet' || value === 'normal';

let levels: Levels = { sound: 'normal', music: 'normal', isMuted: false };
try {
  const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Levels>;
  levels = {
    sound: isLevel(saved.sound) ? saved.sound : 'normal',
    music: isLevel(saved.music) ? saved.music : 'normal',
    isMuted: saved.isMuted === true
  };
} catch {
  // Storage is blocked or damaged. The choice then lasts until the page closes.
}
const apply = () => setVolumes({ effects: levels.isMuted ? 0 : VOLUME[levels.sound], music: levels.isMuted ? 0 : VOLUME[levels.music] });
apply();

const listeners = new Set<() => void>();
export function setLevels(change: Partial<Levels>): void {
  levels = { ...levels, ...change };
  apply();
  try { localStorage.setItem(KEY, JSON.stringify(levels)); } catch { /* As above. */ }
  listeners.forEach((listener) => listener());
}
export const useLevels = (): Levels => useSyncExternalStore(
  (listener) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
  () => levels
);
