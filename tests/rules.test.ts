import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CARDS, type CardId } from '../src/data/cards';
import { autoStep, BOTS, chooseAction, LEVELS, pickNames } from '../src/rules/bots';
import { bustChance } from '../src/rules/odds';
import { act, buildDeck, canChoose, newMatch, nextRound, type Match, type PlayerId, type Random } from '../src/rules/match';

function seeded(seed: number): Random {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** Dice that land on these faces of a d6, in order. */
const dice = (...faces: number[]): Random => () => (faces.shift()! - 0.5) / 6;
const fresh = (change: (m: Match) => void = () => {}): Match => {
  const m = newMatch(seeded(1));
  change(m);
  m.seen = [structuredClone(m.players[0]), structuredClone(m.players[1])];
  return m;
};
const never: Random = () => { throw new Error('nothing should be random here'); };
const both = (m: Match, a: 'roll' | 'set', b: 'roll' | 'set', random: Random = never) => act(act(m, 0, { type: a }, random), 1, { type: b }, random);
function play(m: Match, player: PlayerId, card: CardId, random: Random = never) {
  const next = structuredClone(m);
  next.players[player].hand[0] = card;
  return act(next, player, { type: 'card', card }, random);
}
const powers = (a: number, b: number) => (m: Match) => { m.players[0].power = a; m.players[1].power = b; };
const healths = (m: Match) => m.players.map((p) => p.health);
/** Player 0 wins a round after playing these cards, and the next round starts. */
const winWith = (...cards: CardId[]) => {
  let m = fresh(powers(8, 5));
  for (const card of cards) m = play(m, 0, card);
  return nextRound(both(m, 'set', 'set'), seeded(2));
};

test('the deck has 28 cards, 2 of each, and hands start at 3', () => {
  assert.equal(buildDeck().length, 28);
  assert.ok(CARDS.every((c) => c.count === 2));
  const m = fresh();
  assert.deepEqual(m.players.map((p) => [p.health, p.hand.length, p.deck.length, p.max]), [[10, 3, 25, 12], [10, 3, 25, 12]]);
});

test('rolls and cards stay hidden until both have chosen', () => {
  let m = play(fresh(), 0, 'focus-3');
  m = act(m, 0, { type: 'roll' }, never);
  assert.equal(m.seen[0].power, 0);
  assert.deepEqual(m.seen[0].played, []);
  assert.throws(() => act(m, 0, { type: 'roll' }, never));
  m = act(m, 1, { type: 'roll' }, dice(4, 2));
  assert.deepEqual([m.seen[0].power, m.seen[1].power], [7, 2]);
});

test('when one sets, the other plays on alone', () => {
  let m = both(fresh(powers(8, 5)), 'set', 'roll', dice(2));
  assert.equal(m.outcome, null);
  assert.equal(canChoose(m, 0), false);
  m = act(m, 1, { type: 'roll' }, dice(4));
  assert.equal(m.players[1].power, 11);
  m = act(m, 1, { type: 'set' }, never);
  assert.deepEqual(m.outcome, { kind: 'win', winner: 1, damage: 2 });
  assert.deepEqual(healths(m), [8, 10]);
});

test('an overcharge drops power to 0, and the other can still overcharge too', () => {
  let m = both(fresh(powers(10, 10)), 'roll', 'roll', dice(5, 1));
  assert.deepEqual([m.players[0].status, m.players[0].power, m.outcome], ['overcharged', 0, null]);
  const alone = act(m, 1, { type: 'set' }, never);
  assert.deepEqual(healths(alone), [8, 10]);
  m = act(m, 1, { type: 'roll' }, dice(6));
  assert.deepEqual(m.outcome, { kind: 'both-overcharged' });
  assert.deepEqual(healths(m), [9, 9]);
});

test('reaching the max sets you, by roll or by Focus, and a tie costs both 1 Health', () => {
  let m = play(fresh(powers(9, 8)), 0, 'focus-3');
  assert.equal(canChoose(m, 0), false);
  m = act(m, 1, { type: 'roll' }, dice(4));
  assert.deepEqual(m.outcome, { kind: 'tie' });
  assert.deepEqual(healths(m), [9, 9]);
});

test('Focus cannot pass the max and Restraint stops at 0', () => {
  assert.throws(() => play(fresh(powers(10, 0)), 0, 'focus-3'));
  assert.equal(play(fresh(powers(2, 0)), 0, 'restraint-3').players[0].power, 0);
});

test('Arcane Shield adds 1 to the max for one round and still deals damage', () => {
  const m = play(fresh(powers(11, 12)), 0, 'arcane-shield');
  assert.equal(m.players[0].max, 13);
  m.players[1].status = 'set';
  const done = act(m, 0, { type: 'roll' }, dice(2));
  assert.deepEqual(healths(done), [10, 8]);
  assert.equal(nextRound(done, seeded(1)).players[0].max, 12);
});

test('Constraint makes the die smaller for this round only', () => {
  let m = play(fresh(powers(8, 5)), 0, 'constraint');
  assert.equal(m.players[0].die, 1);
  m = play(m, 0, 'constraint');
  assert.equal(m.players[0].die, 0);
  assert.throws(() => play(m, 0, 'constraint'));
  assert.equal(nextRound(both(m, 'set', 'set'), seeded(1)).players[0].die, 2);
});

test('Discharge undoes one overcharge, and only covers the next roll', () => {
  const m = play(fresh(powers(10, 2)), 0, 'discharge');
  const saved = both(m, 'roll', 'roll', dice(6, 1));
  assert.deepEqual([saved.players[0].power, saved.players[0].status, saved.players[0].safe], [10, 'playing', false]);
  assert.equal(both(m, 'roll', 'roll', dice(1, 1)).players[0].safe, false);
});

test('Hex, Arcane Blast and Enrage hit the loser for one round', () => {
  const hex = winWith('hex');
  assert.deepEqual(hex.players.map((p) => [p.die, p.max]), [[2, 16], [3, 16]]);
  const blast = winWith('arcane-blast');
  assert.equal(both(blast, 'roll', 'roll', dice(3, 3)).players[1].power, 4);
  const enrage = winWith('enrage');
  const rolled = both(enrage, 'roll', 'roll', dice(3, 2, 4));
  assert.deepEqual([rolled.players[0].power, rolled.players[1].power, rolled.players[1].faces], [3, 6, [2, 4]]);
  const after = nextRound(both(rolled, 'set', 'set'), seeded(3));
  assert.deepEqual(after.players.map((p) => p.dice), [1, 1]);
});

test('win cards do nothing when the round is lost', () => {
  const m = nextRound(both(play(fresh(powers(5, 8)), 0, 'hex'), 'set', 'set'), seeded(1));
  assert.deepEqual(m.players.map((p) => [p.die, p.max]), [[2, 12], [2, 12]]);
});

test('Gamble shrinks the die of whoever wins, no matter who played it', () => {
  assert.deepEqual(winWith('gamble').players.map((p) => p.die), [1, 2]);
  const m = nextRound(both(play(fresh(powers(5, 8)), 0, 'gamble'), 'set', 'set'), seeded(1));
  assert.deepEqual(m.players.map((p) => p.die), [2, 1]);
});

test('Fireball adds 1 damage to each win in a row, until a round is not won', () => {
  let m = winWith('fireball');
  assert.deepEqual(healths(m), [10, 8]);
  const round = (a: number, b: number) => {
    const next = structuredClone(m);
    powers(a, b)(next);
    m = nextRound(both(next, 'set', 'set'), seeded(4));
    return healths(m)[1];
  };
  assert.equal(round(8, 5), 5);
  assert.equal(round(8, 5), 2);
  assert.equal(round(6, 6), 1);
  m.players[1].health = 9;
  assert.equal(round(8, 5), 7);
});

test('first to 2 duels wins, and each duel starts fresh', () => {
  const nearly = (m: Match) => { powers(8, 5)(m); m.players[0].health = 3; m.players[1].health = 1; };
  let m = both(fresh(nearly), 'set', 'set');
  assert.deepEqual([m.duelEnd, m.winner, m.players[0].duels], [0, null, 1]);
  m = nextRound(m, seeded(5));
  assert.deepEqual([m.duel, m.round, ...healths(m)], [2, 1, 10, 10]);
  assert.deepEqual(m.players.map((p) => p.hand.length + p.deck.length), [28, 28]);
  nearly(m);
  m = both(m, 'set', 'set');
  assert.equal(m.winner, 0);
  assert.throws(() => nextRound(m, never));
});

test('both falling together is a tied duel that counts for nobody', () => {
  const m = both(fresh((x) => { powers(10, 10)(x); for (const p of x.players) p.health = 1; }), 'roll', 'roll', dice(6, 6));
  assert.deepEqual([m.duelEnd, m.winner, ...m.players.map((p) => p.duels)], ['tie', null, 0, 0]);
  assert.equal(nextRound(m, seeded(1)).duel, 2);
});

test('every bot finishes matches by the rules, and never loses cards', () => {
  LEVELS.forEach((level, i) => {
    const random = seeded(i + 10);
    let m = newMatch(random, pickNames([level, level], random));
    for (;;) {
      while (!m.outcome) for (const p of [0, 1] as const) while (canChoose(m, p)) m = act(m, p, chooseAction(m, p, level, random), random);
      for (const p of m.players) assert.equal(p.hand.length + p.deck.length + p.discard.length, 28);
      if (m.winner !== null) break;
      m = nextRound(m, random);
    }
    assert.equal(new Set(m.names).size, 2);
    assert.ok(m.names.every((n) => BOTS[level].names.includes(n)));
  });
});

test('Hard and Expert never set on a total that is already beaten', () => {
  for (const level of ['hard', 'expert'] as const) {
    const m = fresh((x) => { powers(9, 11)(x); x.players[1].status = 'set'; x.players[0].hand = []; });
    assert.deepEqual(chooseAction(m, 0, level, never), { type: 'roll' });
  }
});

test('the bust chance follows the die, extra dice and Discharge', () => {
  const at = (power: number, change = {}) => bustChance({ power, max: 12, die: 2, dice: 1, plus: 0, safe: false, ...change });
  assert.equal(at(6), 0);
  assert.ok(Math.abs(at(7) - 1 / 6) < 1e-9);
  assert.ok(Math.abs(at(11) - 5 / 6) < 1e-9);
  assert.equal(at(11, { safe: true }), 0);
  assert.equal(at(10, { die: 0 }), 0);
  assert.ok(Math.abs(at(6, { dice: 2 }) - 21 / 36) < 1e-9);
});

test('a reveal says what each wizard did', () => {
  let m = play(fresh(powers(10, 4)), 0, 'discharge');
  m = both(m, 'roll', 'set', dice(6));
  assert.deepEqual(m.reveals, [{ did: 'roll', from: 10, cards: ['discharge'], saved: true, burning: false }, { did: 'set', from: 4, cards: [], saved: false, burning: false }]);
});

test('bots answer only the current choice, and the stage always goes up', () => {
  const random = seeded(8);
  let m = act(newMatch(random), 0, { type: 'roll' }, random);
  const next = autoStep(m, ['human', 'hard'], random)!;
  assert.equal(next.stage, m.stage + 1);
  m = newMatch(random);
  assert.equal(autoStep(m, ['human', 'human'], random), null);
  for (let n = autoStep(m, ['easy', 'expert'], random); n; n = autoStep(n, ['easy', 'expert'], random)) { assert.equal(n.stage, m.stage + 1); m = n; }
  assert.notEqual(m.winner, null);
});
