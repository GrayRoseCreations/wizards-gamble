import type { CardId } from '../data/cards';
import { act, canChoose, type Action, type Match, type PlayerId, type PlayerState, type Random } from '../rules/match';

const HIDDEN: CardId = 'focus-1';
/** Only the newest lines are sent, so a long match stays small. */
const LOG_LINES = 200;
const hide = (count: number): CardId[] => Array<CardId>(count).fill(HIDDEN);

/**
 * The match as one player may see it. The enemy looks as they did at the last reveal, so cards and choices
 * made since then stay secret. Someone who is only watching gets that for both players.
 */
export function viewFor(match: Match, viewer: PlayerId | null): Match {
  const mask = (player: PlayerId): PlayerState => {
    const state = match.players[player];
    if (player === viewer) return { ...state, deck: hide(state.deck.length) };
    const secret = state.played.length - match.seen[player].played.length;
    return {
      ...state, ...match.seen[player],
      // Shows that they have chosen, but not what.
      choice: state.choice && 'set',
      deck: hide(state.deck.length), hand: hide(state.hand.length + secret), discard: hide(state.discard.length - secret)
    };
  };
  return { ...match, players: [mask(0), mask(1)], log: match.log.slice(-LOG_LINES) };
}

/** Names one choice. It changes with every reveal and every card played. */
export const turnIdOf = (match: Match, player: PlayerId, epoch: number) => `${epoch}-${match.stage}-${match.players[player].played.length}`;

/** Applies a move that arrived from another device. Throws unless that player is choosing and the move is legal. */
export function applyRemoteMove(match: Match, player: PlayerId, action: Action, random: Random): Match {
  if (!canChoose(match, player)) throw new Error('It is not your turn');
  if (!['card', 'roll', 'set'].includes(action?.type)) throw new Error('Unknown move');
  return act(match, player, action, random);
}
