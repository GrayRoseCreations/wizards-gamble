import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanKey, cleanName, showKey } from '../src/net/rooms';
import { applyRemoteMove, turnIdOf, viewFor } from '../src/net/view';
import { autoStep } from '../src/rules/bots';
import { act, canPlay, newMatch, type Match } from '../src/rules/match';
import { addMoment, advance, phasesOf, shownWizard, startPlayback } from '../src/screens/playback';

/** A small repeatable random number generator. */
function seeded(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const isHidden = (cards: readonly string[]) => cards.every((card) => card === 'focus-1');

test('nobody sees the enemy\'s hand, or what they chose before the reveal', () => {
  const random = seeded(3);
  let match = newMatch(random);
  match.players[0].hand[0] = 'arcane-shield';
  match = act(match, 0, { type: 'card', card: 'arcane-shield' }, random);
  match = act(match, 0, { type: 'roll' }, random);
  for (const viewer of [1, null] as const) {
    const enemy = viewFor(match, viewer).players[0];
    assert.deepEqual([enemy.max, enemy.played.length, enemy.hand.length, enemy.discard.length, enemy.choice], [12, 0, 3, 0, 'set']);
    assert.ok(isHidden(enemy.hand) && isHidden(enemy.deck));
    assert.ok(!JSON.stringify(viewFor(match, viewer)).includes('arcane-shield') || viewer === 1);
  }
  const mine = viewFor(match, 0).players[0];
  assert.deepEqual([mine.max, mine.hand, isHidden(mine.deck)], [13, match.players[0].hand, true]);
});

test('a remote player can only answer their own open choice, with cards they hold', () => {
  const random = seeded(5);
  const match = newMatch(random);
  assert.throws(() => applyRemoteMove(match, 1, { type: 'card', card: 'not-a-card' } as never, random));
  assert.throws(() => applyRemoteMove(match, 1, { type: 'win' } as never, random));
  const chosen = applyRemoteMove(match, 1, { type: 'roll' }, random);
  assert.throws(() => applyRemoteMove(chosen, 1, { type: 'roll' }, random));
  const card = match.players[1].hand.find((id) => canPlay(match.players[1], id))!;
  const played = applyRemoteMove(match, 1, { type: 'card', card }, random);
  assert.notEqual(turnIdOf(played, 1, 7), turnIdOf(match, 1, 7), 'a repeated card move is not played twice');
  assert.equal(turnIdOf(act(match, 0, { type: 'roll' }, random), 1, 7), turnIdOf(match, 1, 7), 'the host choosing first changes nothing');
});

test('even a long match fits in what the database accepts', () => {
  const random = seeded(7);
  let match = newMatch(random);
  let largest = 0;
  for (let i = 0; i < 1500; i++) {
    match = autoStep(match, ['medium', 'easy'], random) ?? { ...newMatch(random, undefined, undefined, match.stage), log: match.log };
    largest = Math.max(largest, JSON.stringify(viewFor(match, 1)).length);
  }
  assert.ok(match.log.length > 1000);
  assert.ok(largest < 100_000, `${largest} characters`);
});

test('reveals are shown in order, and a hidden choice replays nothing', () => {
  const random = seeded(1);
  const seats = ['easy', 'easy'] as const;
  const matches: Match[] = [newMatch(random)];
  for (let i = 0; i < 9; i++) matches.push(autoStep(matches[i]!, seats, random)!);
  let play = startPlayback({ match: matches[0]!, seq: 0 });
  assert.deepEqual(phasesOf(matches[0]!), ['start', 'choose']);
  play = advance(play);
  play = addMoment(play, { match: act(matches[0]!, 0, { type: 'roll' }, random), seq: 1 });
  assert.deepEqual([play.at, play.queue.length], [1, 1]);
  play = addMoment(addMoment(play, { match: matches[1]!, seq: 2 }), { match: matches[2]!, seq: 3 });
  assert.equal(addMoment(play, { match: matches[2]!, seq: 3 }), play);
  play = advance(play);
  assert.deepEqual([play.at, play.queue[0].match.stage], [0, matches[1]!.stage]);
  for (let i = 3; i < 9; i++) play = addMoment(play, { match: matches[i]!, seq: i + 1 });
  assert.ok(play.queue.length <= 4, 'someone far behind catches up');
});

test('Health and power change only once the playback gets there', () => {
  const match = newMatch(seeded(2));
  match.players[0].power = match.seen[0].power = 11;
  match.players[1].power = match.seen[1].power = 5;
  match.players[1].status = match.seen[1].status = 'set';
  const done = act(match, 0, { type: 'roll' }, () => 0.99);
  assert.equal(done.outcome?.kind, 'win');
  const health = (phase: 'roll' | 'land' | 'result') => shownWizard(done, 0, phase, false).health;
  assert.deepEqual([health('roll'), health('land'), health('result')], [10, 10, 8]);
  const tied = structuredClone(done);
  tied.outcome = { kind: 'tie' };
  assert.deepEqual(phasesOf(tied), ['roll', 'land', 'result', 'shrug', 'choose']);
  assert.equal(shownWizard({ ...tied, players: tied.players }, 1, 'land', false).health, tied.players[1].health + 1);
  assert.deepEqual([shownWizard(done, 0, 'roll', false).power, shownWizard(done, 0, 'land', false).status], [11, 'overcharged']);
});

test('lobby keys can be typed in any style', () => {
  assert.equal(cleanKey(' abc-234 '), 'ABC234');
  assert.equal(cleanKey('abc'), '');
  assert.equal(showKey('ABC234'), 'ABC-234');
  assert.equal(cleanName('   '), 'Player');
});
