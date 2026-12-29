import { CARDS, type CardId } from '../src/data/cards';
import { BOTS, chooseAction, LEVELS, type Level } from '../src/rules/bots';
import { act, buildDeck, canChoose, newMatch, nextRound, type Match, type PlayerId } from '../src/rules/match';

// Usage: tsx tools/simulate.ts [matches per pairing] [matches per card] [bot used to test cards]
const matches = Number(process.argv[2] ?? 1000);
const perCard = Number(process.argv[3] ?? 1000);
const testers = process.argv[4] ? [process.argv[4] as Level] : (['hard', 'expert'] as const);
const random = Math.random;
const pct = (n: number, of: number) => `${((100 * n) / of).toFixed(1)}%`;

function run(levels: [Level, Level], without: [CardId?, CardId?] = [], onRound: (match: Match) => void = () => {}) {
  let match = newMatch(random, ['A', 'B'], [buildDeck(without[0]), buildDeck(without[1])]);
  let rounds = 0; let picks = 0;
  for (;;) {
    while (!match.outcome) {
      picks++;
      for (const p of [0, 1] as PlayerId[]) while (canChoose(match, p)) match = act(match, p, chooseAction(match, p, levels[p], random), random);
    }
    rounds++;
    onRound(match);
    if (match.winner !== null) return { winner: match.winner, rounds, duels: match.duel, picks };
    match = nextRound(match, random);
  }
}
const median = (list: number[]) => list.sort((a, b) => a - b)[list.length >> 1]!;

if (matches > 0) console.log(`Bots, ${matches} matches each`);
if (matches > 0) for (const [i, a] of LEVELS.entries()) for (const b of LEVELS.slice(i)) {
  const results = Array.from({ length: matches }, () => run([a, b]));
  const wins = results.filter((r) => r.winner === 0).length;
  console.log(`${BOTS[a].title} vs ${BOTS[b].title}: ${pct(wins, matches)} / ${pct(matches - wins, matches)}, median ${median(results.map((r) => r.rounds))} rounds, ${median(results.map((r) => r.picks))} rolls, ${median(results.map((r) => r.duels))} duels`);
}

for (const level of testers) {
  const kinds = { win: 0, tie: 0, 'both-overcharged': 0 };
  for (let n = 0; n < Math.min(300, perCard); n++) run([level, level], [], (m) => { kinds[m.outcome!.kind]++; });
  const all = kinds.win + kinds.tie + kinds['both-overcharged'];
  console.log(`\n${BOTS[level].title} rounds: ${pct(kinds.win, all)} won, ${pct(kinds.tie, all)} tied, ${pct(kinds['both-overcharged'], all)} both overcharged`);
  console.log(`How often a full deck beats a deck missing one card, ${perCard} matches each (50% means the card adds nothing)`);
  const table = CARDS.map(({ id, name }) => {
    let wins = 0;
    for (let n = 0; n < perCard; n++) { const flip = n % 2 as PlayerId; if (run([level, level], flip ? [id] : [undefined, id]).winner === flip) wins++; }
    return { name, wins };
  }).sort((a, b) => b.wins - a.wins);
  for (const { name, wins } of table) console.log(`  ${name}: ${pct(wins, perCard)}`);
}
