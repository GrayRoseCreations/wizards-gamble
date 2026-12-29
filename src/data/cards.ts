export type CardId =
  | 'focus-1' | 'focus-2' | 'focus-3' | 'restraint-1' | 'restraint-2' | 'restraint-3'
  | 'arcane-shield' | 'constraint' | 'discharge' | 'gamble' | 'arcane-blast' | 'hex' | 'enrage' | 'fireball';

export interface Card {
  id: CardId;
  name: string;
  count: number;
  text: string;
  /** Fits on a small card. */
  short: string;
  kind: 'power' | 'drop' | 'self' | 'attack';
  lasts: string;
  /** Change to your power when played. */
  power?: number;
}

export const CARDS: readonly Card[] = [
  { id: 'focus-1', name: 'Focus +1', count: 2, power: 1, text: 'Add 1 to your power', short: 'Add 1 power', kind: 'power', lasts: 'Instant' },
  { id: 'focus-2', name: 'Focus +2', count: 2, power: 2, text: 'Add 2 to your power. Not if it takes you over your max', short: 'Add 2 power', kind: 'power', lasts: 'Instant' },
  { id: 'focus-3', name: 'Focus +3', count: 2, power: 3, text: 'Add 3 to your power. Not if it takes you over your max', short: 'Add 3 power', kind: 'power', lasts: 'Instant' },
  { id: 'restraint-1', name: 'Restraint -1', count: 2, power: -1, text: 'Remove 1 from your power', short: 'Remove 1 power', kind: 'drop', lasts: 'Instant' },
  { id: 'restraint-2', name: 'Restraint -2', count: 2, power: -2, text: 'Remove 2 from your power', short: 'Remove 2 power', kind: 'drop', lasts: 'Instant' },
  { id: 'restraint-3', name: 'Restraint -3', count: 2, power: -3, text: 'Remove 3 from your power', short: 'Remove 3 power', kind: 'drop', lasts: 'Instant' },
  { id: 'arcane-shield', name: 'Arcane Shield', count: 2, text: 'Your max goes up by 1', short: '+1 max this round', kind: 'self', lasts: 'This round' },
  { id: 'constraint', name: 'Constraint', count: 2, text: 'Your die is 1 size smaller', short: 'Smaller die this round', kind: 'self', lasts: 'This round' },
  { id: 'discharge', name: 'Discharge', count: 2, text: 'If your next roll would overcharge you, the extra energy is discharged and the roll does not count', short: 'Undoes your next roll if it overcharges', kind: 'self', lasts: 'Your next roll' },
  { id: 'gamble', name: 'Gamble', count: 2, text: 'Whoever wins this round gets a die 1 size smaller', short: 'Round winner gets a smaller die next', kind: 'self', lasts: 'Next round' },
  { id: 'arcane-blast', name: 'Arcane Blast', count: 2, text: 'Win this round and the enemy adds 1 to every die roll', short: 'Win: enemy adds 1 to each die next', kind: 'attack', lasts: 'Next round' },
  { id: 'hex', name: 'Hex', count: 2, text: "Win this round and the enemy's die is 1 size larger. Both maxes are 16", short: 'Win: enemy gets a larger die next', kind: 'attack', lasts: 'Next round' },
  { id: 'enrage', name: 'Enrage', count: 2, text: 'Win this round and the enemy must roll 2 dice at a time', short: 'Win: enemy rolls 2 dice next', kind: 'attack', lasts: 'Next round' },
  { id: 'fireball', name: 'Fireball', count: 2, text: 'Win this round, then each win in a row deals 1 extra damage', short: 'Win: wins in a row deal 1 extra', kind: 'attack', lasts: 'Until you fail to win' }
];

/** Cards that only do something if a round is won after playing them. */
export const WIN_CARDS: readonly CardId[] = ['hex', 'arcane-blast', 'enrage', 'fireball', 'gamble'];

const byId = new Map(CARDS.map((card) => [card.id, card]));
export const getCard = (id: CardId): Card => byId.get(id)!;
