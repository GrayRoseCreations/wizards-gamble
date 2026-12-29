import { CARDS, getCard, type CardId } from '../data/cards';

export type PlayerId = 0 | 1;
export type Random = () => number;
export type Status = 'playing' | 'set' | 'overcharged';

export const HEALTH = 10;
/** Health lost by the loser of a round. */
export const WIN_DAMAGE = 2;
/** Health each player loses when a round is tied or both overcharge. */
export const TIE_DAMAGE = 1;
const FIREBALL_EXTRA = 1;
export const HAND = 3;
export const BASE_MAX = 12;
export const HEX_MAX = 16;
export const DUELS_TO_WIN = 2;
export const DICE = [2, 4, 6, 8] as const;
const D6 = 2;

/** What both players can see. An opponent's card plays stay hidden until both have chosen. */
export interface Wizard {
  power: number;
  max: number;
  /** Index into DICE. */
  die: number;
  /** Dice thrown per roll. Enrage makes it 2. */
  dice: number;
  /** Added to every die roll. Arcane Blast makes it 1. */
  plus: number;
  status: Status;
  /** Discharge covers the next roll. */
  safe: boolean;
  played: CardId[];
  /** The last dice thrown this round. */
  faces: number[];
}
type NextRound = Partial<Record<'hex' | 'arcane-blast' | 'enrage' | 'gamble', boolean>>;
export interface PlayerState extends Wizard {
  health: number;
  duels: number;
  /** This player's Fireball is burning the enemy: their wins deal 1 extra damage. */
  burning: boolean;
  choice: 'roll' | 'set' | null;
  next: NextRound;
  deck: CardId[]; hand: CardId[]; discard: CardId[];
}
export type Outcome = { kind: 'win'; winner: PlayerId; damage: number } | { kind: 'tie' } | { kind: 'both-overcharged' };
/** The Health a player lost in a finished round. */
export const damageTo = (outcome: Outcome, player: PlayerId): number =>
  outcome.kind !== 'win' ? TIE_DAMAGE : outcome.winner === player ? 0 : outcome.damage;
/** What a wizard did at the last reveal, for the screen to play back. */
export interface Reveal {
  did: 'roll' | 'set' | 'waited';
  /** Power after cards, before the roll. */
  from: number;
  cards: CardId[];
  /** Discharge undid the roll. */
  saved: boolean;
  /** Their Fireball was already burning before this reveal. */
  burning: boolean;
}
export interface Match {
  /** Goes up with every reveal and every new round, and never goes back. */
  stage: number;
  /** Null at the start of a round. */
  reveals: [Reveal, Reveal] | null;
  duel: number;
  round: number;
  players: [PlayerState, PlayerState];
  /** Each wizard as of the last reveal. This is all the opponent may be shown. */
  seen: [Wizard, Wizard];
  /** Set once the round is over. Call nextRound to go on. */
  outcome: Outcome | null;
  /** How the duel ended, on the round that ends it. */
  duelEnd: PlayerId | 'tie' | null;
  winner: PlayerId | null;
  names: [string, string];
  log: string[];
}
export type Action = { type: 'card'; card: CardId } | { type: 'roll' } | { type: 'set' };

export const other = (player: PlayerId): PlayerId => (player === 0 ? 1 : 0);

export function shuffle<T>(items: readonly T[], random: Random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j]!, result[i]!];
  }
  return result;
}
export const buildDeck = (without?: CardId): CardId[] =>
  CARDS.filter((c) => c.id !== without).flatMap((c) => Array<CardId>(c.count).fill(c.id));

const freshRound = () => ({ power: 0, max: BASE_MAX, die: D6, dice: 1, plus: 0, status: 'playing' as Status, safe: false, played: [], faces: [], choice: null });

/** `decks` is only for testing how strong a card is. */
export function newMatch(random: Random, names: [string, string] = ['Player 1', 'Player 2'], decks: [CardId[], CardId[]] = [buildDeck(), buildDeck()], stage = 0): Match {
  const player = (deck: CardId[]): PlayerState => ({ ...freshRound(), health: HEALTH, duels: 0, burning: false, next: {}, deck: shuffle(deck, random), hand: [], discard: [] });
  const players: [PlayerState, PlayerState] = [player(decks[0]), player(decks[1])];
  const match: Match = { stage, reveals: null, duel: 1, round: 0, players, seen: [look(players[0]), look(players[1])], outcome: null, duelEnd: null, winner: null, names, log: [] };
  startRound(match, random);
  return match;
}

function look(p: PlayerState): Wizard {
  const { power, max, die, dice, plus, status, safe, played, faces } = p;
  return { power, max, die, dice, plus, status, safe, played: [...played], faces: [...faces] };
}
const reveal = (match: Match) => { match.seen = [look(match.players[0]), look(match.players[1])]; };

function startRound(match: Match, random: Random) {
  match.round += 1;
  match.stage += 1;
  match.reveals = null;
  match.outcome = null;
  const hexed = match.players.some((p) => p.next.hex);
  for (const p of match.players) {
    const { next } = p;
    Object.assign(p, freshRound(), { next: {} });
    if (hexed) p.max = HEX_MAX;
    p.die = Math.min(DICE.length - 1, Math.max(0, D6 + (next.hex ? 1 : 0) - (next.gamble ? 1 : 0)));
    if (next['arcane-blast']) p.plus = 1;
    if (next.enrage) p.dice = 2;
    while (p.hand.length < HAND) {
      if (p.deck.length === 0) {
        if (p.discard.length === 0) break;
        p.deck = shuffle(p.discard, random);
        p.discard = [];
      }
      p.hand.push(p.deck.pop()!);
    }
  }
  reveal(match);
  match.log.push(`Duel ${match.duel}, round ${match.round}.`);
}

/** Goes on after a finished round, starting a new duel when one has just ended. */
export function nextRound(before: Match, random: Random): Match {
  if (!before.outcome) throw new Error('The round is not over');
  if (before.winner !== null) throw new Error('The match is over');
  const match = structuredClone(before);
  if (match.duelEnd !== null) {
    match.duel += 1;
    match.round = 0;
    match.duelEnd = null;
    for (const p of match.players) {
      p.deck = shuffle([...p.deck, ...p.hand, ...p.discard], random);
      Object.assign(p, { health: HEALTH, burning: false, next: {}, hand: [], discard: [] });
    }
  }
  startRound(match, random);
  return match;
}

export const canChoose = (match: Match, player: PlayerId) =>
  !match.outcome && match.players[player].status === 'playing' && match.players[player].choice === null;

export function canPlay(p: PlayerState, card: CardId): boolean {
  const change = getCard(card).power ?? 0;
  if (change > 0) return p.power + change <= p.max;
  if (change < 0) return p.power > 0;
  if (card === 'constraint') return p.die > 0;
  if (card === 'discharge') return !p.safe;
  return card === 'arcane-shield' || !p.played.includes(card);
}

/** Applies one action and returns the new match. Throws if the action breaks the rules. */
export function act(before: Match, player: PlayerId, action: Action, random: Random): Match {
  if (!canChoose(before, player)) throw new Error('This player is not choosing now');
  const match = structuredClone(before);
  const p = match.players[player];
  if (action.type === 'card') {
    const at = p.hand.indexOf(action.card);
    if (at < 0) throw new Error('That card is not in your hand');
    if (!canPlay(p, action.card)) throw new Error('That card cannot be played now');
    p.hand.splice(at, 1);
    p.discard.push(action.card);
    p.played.push(action.card);
    p.power = Math.max(0, p.power + (getCard(action.card).power ?? 0));
    if (action.card === 'arcane-shield') p.max += 1;
    if (action.card === 'constraint') p.die -= 1;
    if (action.card === 'discharge') p.safe = true;
    if (p.power !== p.max) return match;
    p.choice = 'set';
  } else {
    p.choice = action.type;
  }
  if (match.players.every((q) => q.choice !== null || q.status !== 'playing')) resolve(match, random);
  return match;
}

/** Both have chosen: show the cards and the rolls together. */
function resolve(match: Match, random: Random) {
  match.stage += 1;
  match.reveals = match.players.map((p, i) => {
    const name = match.names[i as PlayerId];
    const cards = p.played.slice(match.seen[i as PlayerId].played.length);
    const reveal: Reveal = { did: p.choice ?? 'waited', from: p.power, cards, saved: false, burning: p.burning };
    for (const card of cards) match.log.push(`${name} plays ${getCard(card).name}.`);
    if (p.choice === 'set') {
      p.status = 'set';
      match.log.push(`${name} sets at ${p.power}.`);
    } else if (p.choice === 'roll') {
      p.faces = Array.from({ length: p.dice }, () => 1 + Math.floor(random() * DICE[p.die]!));
      const total = p.power + p.faces.reduce((sum, face) => sum + face + p.plus, 0);
      if (total <= p.max) {
        match.log.push(`${name} rolls ${total - p.power} and has ${total}.`);
        p.power = total;
        if (total === p.max) p.status = 'set';
      } else if (p.safe) {
        match.log.push(`${name} would overcharge, but Discharge undoes the roll.`);
        reveal.saved = true;
      } else {
        match.log.push(`${name} overcharges with ${total}!`);
        p.power = 0;
        p.status = 'overcharged';
      }
      p.safe = false;
    }
    p.choice = null;
    return reveal;
  }) as [Reveal, Reveal];
  if (match.players.every((p) => p.status !== 'playing')) endRound(match);
  reveal(match);
}

function endRound(match: Match) {
  const [a, b] = match.players;
  const score = (p: PlayerState) => (p.status === 'overcharged' ? -1 : p.power);
  const difference = score(a) - score(b);
  if (difference === 0) {
    const both = a.status === 'overcharged';
    match.outcome = { kind: both ? 'both-overcharged' : 'tie' };
    for (const p of match.players) {
      p.health -= TIE_DAMAGE;
      p.burning = false;
    }
    match.log.push(`${both ? 'Both overcharged' : 'The round is a tie'}. Each loses ${TIE_DAMAGE} Health.`);
  } else {
    const winner: PlayerId = difference > 0 ? 0 : 1;
    const won = match.players[winner];
    const lost = match.players[other(winner)];
    const damage = Math.min(lost.health, WIN_DAMAGE + (won.burning ? FIREBALL_EXTRA : 0));
    lost.health -= damage;
    lost.burning = false;
    if (won.played.includes('fireball')) won.burning = true;
    for (const card of ['hex', 'arcane-blast', 'enrage'] as const) if (won.played.includes(card)) lost.next[card] = true;
    if (match.players.some((p) => p.played.includes('gamble'))) won.next.gamble = true;
    match.outcome = { kind: 'win', winner, damage };
    match.log.push(`${match.names[winner]} wins the round. ${match.names[other(winner)]} loses ${damage} Health.`);
  }
  if (a.health > 0 && b.health > 0) return;
  if (a.health <= 0 && b.health <= 0) {
    match.duelEnd = 'tie';
    match.log.push('Both wizards fall. The duel is a tie and counts for nobody.');
    return;
  }
  const victor: PlayerId = a.health > 0 ? 0 : 1;
  match.duelEnd = victor;
  match.players[victor].duels += 1;
  if (match.players[victor].duels === DUELS_TO_WIN) match.winner = victor;
  match.log.push(`${match.names[victor]} wins the ${match.winner === null ? 'duel' : 'match'}!`);
}
