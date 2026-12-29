import { canChoose, type Match } from '../rules/match';
import type { Seat } from '../savedMatch';

/** Whether the match can move on without a person: a finished round, or a bot that has not chosen. */
export const needsAuto = (match: Match, seats: readonly Seat[]): boolean =>
  match.winner === null && (match.outcome !== null || ([0, 1] as const).some((p) => seats[p] !== 'human' && canChoose(match, p)));
