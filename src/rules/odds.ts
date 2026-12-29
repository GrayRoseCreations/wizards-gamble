import { DICE, type Wizard } from './match';

type Fighter = Pick<Wizard, 'power' | 'max' | 'die' | 'dice' | 'plus' | 'safe'>;
/** Answers repeat a lot, so keep them. Cleared when large to stay light in a browser. */
function remember<T>(work: (me: Fighter, foe: Fighter) => T): (me: Fighter, foe: Fighter) => T {
  const known = new Map<string, T>();
  const key = (f: Fighter) => `${f.power},${f.max},${f.die},${f.dice},${f.plus},${f.safe}`;
  return (me, foe) => {
    const id = `${key(me)}|${key(foe)}`;
    let answer = known.get(id);
    if (answer === undefined) {
      if (known.size > 20000) known.clear();
      answer = work(me, foe);
      known.set(id, answer);
    }
    return answer;
  };
}
/** What a roll can add, and how likely each total is. */
function rolls({ die, dice, plus }: Fighter): [number, number][] {
  let totals = new Map([[0, 1]]);
  for (let i = 0; i < dice; i++) {
    const next = new Map<number, number>();
    for (const [sum, p] of totals) for (let face = 1; face <= DICE[die]!; face++) {
      next.set(sum + face + plus, (next.get(sum + face + plus) ?? 0) + p / DICE[die]!);
    }
    totals = next;
  }
  return [...totals];
}

/** Values run from -1 (sure to lose the round) to 1 (sure to win it). Null is an overcharge. */
const compare = (a: number | null, b: number | null) => Math.sign((a ?? -1) - (b ?? -1));

/** Playing on alone against a total that no longer changes. */
export function soloValue(me: Fighter, target: number | null): { roll: number; best: number } {
  const options = rolls(me);
  const memo = new Map<number, number>();
  const rollFrom = (power: number, safe: boolean): number => options.reduce((sum, [add, p]) => {
    const total = power + add;
    if (total > me.max) return sum + p * (safe ? bestFrom(power) : compare(null, target));
    return sum + p * (total === me.max ? compare(total, target) : bestFrom(total));
  }, 0);
  const bestFrom = (power: number): number => {
    const known = memo.get(power);
    if (known !== undefined) return known;
    const stop = compare(power, target);
    const value = stop === 1 ? 1 : Math.max(stop, rollFrom(power, false));
    memo.set(power, value);
    return value;
  };
  const roll = rollFrom(me.power, me.safe);
  return { roll, best: Math.max(compare(me.power, target), roll) };
}

/** Both still rolling. Assumes the enemy sets within 3 of their max, as most players do. */
export const duelValue = remember((me, foe): { roll: number; set: number } => {
  const mine = rolls(me);
  const theirs = rolls(foe);
  const memo = new Map<number, number>();
  const alone = new Map<string, number>();
  const solo = (who: 'me' | 'foe', power: number, target: number | null) => {
    const key = `${who}${power}/${target}`;
    let value = alone.get(key);
    if (value === undefined) {
      const fighter = who === 'me' ? me : foe;
      value = power === fighter.max ? compare(power, target) : soloValue({ ...fighter, power, safe: false }, target).best;
      alone.set(key, value);
    }
    return value;
  };
  const foeSets = (f: number) => foe.max - f <= 3;
  const setAt = (p: number, f: number): number => foeSets(f) ? compare(p, f)
    : theirs.reduce((sum, [add, q]) => sum - q * (f + add > foe.max ? compare(null, p) : solo('foe', f + add, p)), 0);
  const rollAt = (p: number, f: number, safe: boolean): number => {
    let value = 0;
    for (const [add, chance] of mine) {
      const total = p + add > me.max ? (safe ? p : null) : p + add;
      const done = total === null || total === me.max;
      if (foeSets(f)) { value += chance * (done ? compare(total, f) : solo('me', total!, f)); continue; }
      for (const [more, q] of theirs) {
        const enemy = f + more > foe.max ? null : f + more;
        const over = enemy === null || enemy === foe.max;
        value += chance * q * (done ? (over ? compare(total, enemy) : -solo('foe', enemy!, total)) : over ? solo('me', total!, enemy) : best(total!, enemy!));
      }
    }
    return value;
  };
  const best = (p: number, f: number): number => {
    const key = p * 100 + f;
    let value = memo.get(key);
    // Discharge can leave power where it was, but the enemy always moves on, so this ends.
    if (value === undefined) { value = Math.max(setAt(p, f), rollAt(p, f, false)); memo.set(key, value); }
    return value;
  };
  return { roll: rollAt(me.power, foe.power, me.safe), set: setAt(me.power, foe.power) };
});

/** The chance that the next roll overcharges, from 0 to 1. */
export const bustChance = (me: Fighter): number =>
  me.safe ? 0 : rolls(me).reduce((sum, [add, p]) => (me.power + add > me.max ? sum + p : sum), 0);
