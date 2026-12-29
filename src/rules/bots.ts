import { getCard, WIN_CARDS, type CardId } from '../data/cards';
import { act, canChoose, canPlay, nextRound, other, type Action, type Match, type PlayerId, type PlayerState, type Random, type Wizard } from './match';
import { duelValue, soloValue } from './odds';

export type Level = 'easy' | 'medium' | 'hard' | 'expert';
export const BOTS: Readonly<Record<Level, { title: string; names: readonly [string, string] }>> = {
  easy: { title: 'Easy', names: ['Pip', 'Wren'] },
  medium: { title: 'Medium', names: ['Alaric', 'Isolde'] },
  hard: { title: 'Hard', names: ['Mordane', 'Morwenna'] },
  expert: { title: 'Expert', names: ['Zephyrus', 'Zenobia'] }
};
export const LEVELS = Object.keys(BOTS) as Level[];

/** One name per bot, his or hers at random. Two bots of the same level never share it. */
export function pickNames(seats: readonly ('human' | Level)[], random: Random): [string, string] {
  const names: string[] = [];
  seats.forEach((seat, i) => {
    const options = seat === 'human' ? [`Player ${i + 1}`] : BOTS[seat].names.filter((n) => !names.includes(n));
    names.push(options[Math.floor(random() * options.length)]!);
  });
  return names as [string, string];
}

const ROLL: Action = { type: 'roll' };
const SET: Action = { type: 'set' };
const play = (card: CardId): Action => ({ type: 'card', card });

/** Bots choose and finished rounds move on by themselves. Returns null when only people are left to choose. */
export function autoStep(match: Match, seats: readonly ('human' | Level)[], random: Random): Match | null {
  if (match.winner !== null) return null;
  if (match.outcome) return nextRound(match, random);
  let next = match;
  for (const player of [0, 1] as const) {
    const seat = seats[player]!;
    while (seat !== 'human' && next.stage === match.stage && canChoose(next, player)) next = act(next, player, chooseAction(next, player, seat, random), random);
  }
  return next === match ? null : next;
}

/** Bots use their own cards and what the enemy has shown, nothing hidden. */
export function chooseAction(match: Match, player: PlayerId, level: Level, random: Random): Action {
  const me = match.players[player];
  const foe = match.seen[other(player)];
  const cards = me.hand.filter((card) => canPlay(me, card));
  if (level === 'easy') return easy(me, cards, random);
  if (level === 'medium') return medium(me, foe, cards, random);
  return level === 'hard' ? hard(me, foe, cards) : expert(me, foe, cards);
}

function easy(me: PlayerState, cards: CardId[], random: Random): Action {
  if (cards.length > 0 && random() < 0.3) return play(cards[Math.floor(random() * cards.length)]!);
  return me.power >= me.max - 5 + Math.floor(random() * 5) ? SET : ROLL;
}

const isWinning = (me: PlayerState, foe: Wizard) => foe.status === 'overcharged' || (foe.status === 'set' && me.power > foe.power);
const winCard = (cards: CardId[]) => cards.find((card) => WIN_CARDS.includes(card));

function medium(me: PlayerState, foe: Wizard, cards: CardId[], random: Random): Action {
  const gap = me.max - me.power;
  const ready = isWinning(me, foe) || (gap <= 3 && !(foe.status === 'set' && me.power < foe.power));
  const focus = cards.filter((card) => (getCard(card).power ?? 0) > 0).sort().pop();
  if (gap >= 6) {
    // Most useful early, and it keeps the hand from filling up.
    const early = cards.find((card) => (getCard(card).power ?? 0) <= 0);
    if (early && random() < 0.6) return play(early);
  }
  if (focus && !isWinning(me, foe) && gap <= 5) return play(focus);
  if (!ready) return ROLL;
  const bonus = winCard(cards);
  return bonus && random() < 0.5 ? play(bonus) : SET;
}

/** From the original bot instructions: what to play at each distance from the max. */
const PRIORITY: Readonly<Record<number, readonly number[]>> = {
  5: [3, -1, -2, -3], 4: [3, 2, -2, -3, -1], 3: [3, -3, 2, -2, 1, -1], 2: [2, 1, -3, -2, -1], 1: [1, -3, -2, -1]
};
function hard(me: PlayerState, foe: Wizard, cards: CardId[]): Action {
  const bonus = winCard(cards);
  if (isWinning(me, foe)) return bonus ? play(bonus) : SET;
  const gap = me.max - me.power;
  if (gap >= 6) {
    const still = cards.find((card) => getCard(card).power === undefined);
    return still ? play(still) : ROLL;
  }
  for (const change of PRIORITY[gap] ?? []) {
    const card = cards.find((c) => getCard(c).power === change);
    if (card) return play(card);
  }
  // Never set on a losing total: a tie costs both the same, a loss costs only you.
  return gap <= 3 && !(foe.status === 'set' && me.power < foe.power) ? SET : ROLL;
}

/** How much a card must help before it is played. Below zero means getting a new card is worth a small loss. */
const PRICE: Partial<Record<CardId, number>> = { 'focus-1': 0.03, 'focus-2': 0.03, 'focus-3': 0.03, 'restraint-1': -0.05, 'restraint-2': -0.03, 'restraint-3': -0.03, 'discharge': 0.03 };

/** Works out the odds of rolling, setting and each card, then takes the best. */
function expert(me: PlayerState, foe: Wizard, cards: CardId[]): Action {
  const bonus = winCard(cards);
  const judge = (state: PlayerState) => {
    if (foe.status === 'playing') return duelValue(state, foe);
    const target = foe.status === 'overcharged' ? null : foe.power;
    return { roll: soloValue(state, target).roll, set: Math.sign(state.power - (target ?? -1)) };
  };
  const now = judge(me);
  const value = Math.max(now.roll, now.set);
  let pick: CardId | null = null;
  let top = value;
  for (const card of new Set(cards)) {
    if (WIN_CARDS.includes(card)) continue;
    const after: PlayerState = { ...me, power: Math.max(0, me.power + (getCard(card).power ?? 0)) };
    if (card === 'arcane-shield') after.max += 1;
    if (card === 'constraint') after.die -= 1;
    if (card === 'discharge') after.safe = true;
    const result = judge(after);
    const worth = (after.power === after.max ? result.set : Math.max(result.roll, result.set)) - (PRICE[card] ?? 0);
    if (worth > top) { top = worth; pick = card; }
  }
  if (bonus && value > -0.3) return play(bonus);
  if (pick) return play(pick);
  return now.set >= now.roll ? SET : ROLL;
}
