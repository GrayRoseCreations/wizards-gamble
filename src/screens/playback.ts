import { damageTo, type Match, type PlayerId, type Wizard } from '../rules/match';
import type { Speed } from '../savedMatch';

/** One version of the match. `seq` goes up with every change. */
export interface Moment { match: Match; seq: number }

/** The parts of a reveal, in order. The match waits for the next choice in "choose". */
export type Phase = 'start' | 'cards' | 'roll' | 'land' | 'result' | 'shrug' | 'duel' | 'choose';
const TIMES: Record<Exclude<Phase, 'choose'>, number> = { start: 900, cards: 1100, roll: 1000, land: 800, result: 1700, shrug: 1000, duel: 2600 };
export const PACE: Record<Speed, number> = { slow: 1.6, normal: 1, fast: 0.55 };
export const timeOf = (phase: Phase, speed: Speed) => (phase === 'choose' ? 0 : TIMES[phase] * PACE[speed]);

export function phasesOf({ reveals, outcome, duelEnd }: Match): Phase[] {
  if (!reveals) return ['start', 'choose'];
  const phases: Phase[] = [];
  if (reveals.some((r) => r.cards.length > 0)) phases.push('cards');
  if (reveals.some((r) => r.did === 'roll')) phases.push('roll');
  phases.push('land');
  if (outcome) phases.push('result');
  if (outcome?.kind === 'tie' && duelEnd === null) phases.push('shrug');
  if (duelEnd !== null) phases.push('duel');
  return [...phases, 'choose'];
}
export const playbackTime = (match: Match, speed: Speed) => phasesOf(match).reduce((sum, phase) => sum + timeOf(phase, speed), 0);

export interface Playback { queue: readonly [Moment, ...Moment[]]; at: number }
export const startPlayback = (moment: Moment): Playback => ({ queue: [moment], at: 0 });
export const newest = ({ queue }: Playback): Moment => queue[queue.length - 1]!;

/** Adds the newest match. A card or a hidden choice only updates the current stage, so nothing replays. */
export function addMoment(playback: Playback, moment: Moment): Playback {
  const last = newest(playback);
  if (moment.seq <= last.seq) return playback;
  const kept = playback.queue.slice(0, last.match.stage === moment.match.stage ? -1 : undefined);
  // Someone far behind catches up.
  if (kept.length > 3) return startPlayback(moment);
  return { queue: [...kept, moment] as unknown as Playback['queue'], at: playback.at };
}

/** Moves to the next phase, or to the next stage once this one has been shown. */
export function advance({ queue, at }: Playback): Playback {
  const [current, ...rest] = queue;
  if (at < phasesOf(current.match).length - 1) return { queue, at: at + 1 };
  return rest.length > 0 ? { queue: rest as unknown as Playback['queue'], at: 0 } : { queue, at };
}

export interface Shown extends Wizard {
  health: number;
  duels: number;
  /** Fireball is played or burning. */
  onFire: boolean;
}

/** A wizard as they should look in this phase. `isMine` shows cards the enemy can't see yet. */
export function shownWizard(match: Match, player: PlayerId, phase: Phase, isMine: boolean): Shown {
  const state = match.players[player];
  const { outcome, duelEnd } = match;
  const reveal = match.reveals?.[player];
  const wizard: Wizard = { ...(phase === 'choose' && isMine ? state : match.seen[player]) };
  if (reveal && reveal.did !== 'waited' && (phase === 'cards' || phase === 'roll')) Object.assign(wizard, { power: reveal.from, status: 'playing' });
  const isDamageShown = phase === 'result' || phase === 'shrug' || phase === 'duel' || phase === 'choose';
  const isDuelShown = phase === 'duel' || phase === 'choose';
  return {
    ...wizard,
    health: state.health + (outcome && !isDamageShown ? damageTo(outcome, player) : 0),
    duels: state.duels - (duelEnd === player && !isDuelShown ? 1 : 0),
    onFire: (reveal ? reveal.burning : state.burning) || wizard.played.includes('fireball')
  };
}
