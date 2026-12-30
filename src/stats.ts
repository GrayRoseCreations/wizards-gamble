import { useEffect, useRef } from 'react';
import { getCard } from './data/cards';
import { DUELS_TO_WIN, other, type Match, type PlayerId } from './rules/match';
import { add, tracker, type Row, type Use } from './track';

type Seats<T> = [T, T];
interface Run {
  id: string;
  /** Where the match was when it was last counted. */
  mark: string;
  progress: number;
  isDone: boolean;
  seconds: number;
  uses: Seats<Record<string, Use>>;
}
const KEY = 'wizards-gamble-count';
const markOf = (match: Match) => `${match.log.length} ${match.log[match.log.length - 1] ?? ''}`;

function saved(match: Match): Run | null {
  try {
    const run = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Run | null;
    return run?.mark === markOf(match) ? run : null;
  } catch {
    return null;
  }
}
function keep(run: Run) {
  try { sessionStorage.setItem(KEY, JSON.stringify(run)); } catch { /* Only matters after a refresh. */ }
}

interface Table {
  match: Match;
  /** Names with a bot's difficulty in brackets, or plain for a person. */
  names: readonly [string, string];
  /** The seats played on this device. */
  seats: readonly PlayerId[];
  /** True where the rules run: a match on this device, or an online host. */
  isHost: boolean;
}

/** Counts a match for the owner's sheet: how it ended, and how each card did. */
export function useStats(table: Table) {
  const latest = useRef(table);
  latest.current = table;
  const run = useRef<Run | null>(null);
  const { match } = table;

  useEffect(() => {
    const track = tracker();
    const { seats, isHost } = latest.current;
    // Someone who is only watching is not playing.
    if (!track || (!isHost && seats.length === 0)) return;
    let now = run.current;
    if (!now || (now.isDone && match.winner === null) || progressOf(match) < now.progress) {
      if (now && !now.isDone) track.end('Quit');
      now = saved(match);
      if (!now) {
        if (match.winner !== null) return;
        now = { id: `WG${track.code()}`, mark: '', progress: 0, isDone: false, seconds: 0, uses: [{}, {}] };
      }
      run.current = now;
      if (!now.isDone) begin(now, latest);
    }
    if (now.isDone) return;
    if (now.mark !== markOf(match)) count(now, match);
    now.mark = markOf(match);
    now.progress = progressOf(match);
    if (match.winner !== null) {
      now.isDone = true;
      track.end(resultFor(latest.current));
    }
    keep(now);
  }, [match]);

  useEffect(() => () => {
    const now = run.current;
    if (!now || now.isDone) return;
    tracker()?.end('Quit');
    keep(now);
  }, []);
}

function resultFor({ match, seats }: Table): string {
  if (match.winner === null) return 'Quit';
  return seats.length === 1 ? (match.winner === seats[0] ? 'Won' : 'Lost') : 'Finished';
}

function begin(run: Run, latest: { readonly current: Table }) {
  const started = Date.now() - run.seconds * 1000;
  const isBot = (player: PlayerId) => / bot\)?$|bot, /.test(latest.current.names[player]);
  const mode = () => {
    const { seats } = latest.current;
    if (window.location.hash !== '#game') return 'Online';
    return seats.length === 2 ? 'Shared device' : seats.length === 1 ? 'Against a bot' : 'Bots only';
  };
  const both = [0, 1] as const;
  const bots = () => both.filter(isBot);
  tracker()!.begin({
    id: run.id,
    before: run.seconds,
    sum: () => {
      run.seconds = Math.round((Date.now() - started) / 1000);
      return { Mode: mode(), Difficulty: levelOf(bots().map((b) => latest.current.names[b]).join()), Reached: reachedOf(latest.current.match), People: 2 - bots().length, Bots: bots().length };
    },
    rows: (result, { minutes, player }) => {
      const { match, seats, isHost, names } = latest.current;
      const me = seats[0] ?? 0;
      const counted = both.filter((p) => seats.includes(p) || (isHost && isBot(p)));
      return [
        ['Log Card Games', run.id, {
          Player: player, Game: 'Wizard\'s Gamble', Mode: mode(), Result: result, Opponent: isBot(other(me)) ? levelOf(names[other(me)]) + ' bot' : 'Person',
          Rounds: roundsOf(match), Minutes: minutes, 'Own Score': scoreOf(match, me), 'Other Score': scoreOf(match, other(me)), Reached: reachedOf(match)
        }],
        ...counted.flatMap((p) => Object.entries(run.uses[p]).map(([name, use], i): Row => {
          const [kind = '', title = ''] = name.split(':');
          return ['Log Card Use', `${run.id}-${p}-${i}`, {
            Match: run.id, Game: 'Wizard\'s Gamble', Who: isBot(p) ? levelOf(names[p]) + ' bot' : 'Person',
            Result: match.winner === null ? 'Not finished' : match.winner === p ? 'Won' : 'Lost', Kind: kind, Name: title, ...use
          }];
        }))
      ];
    }
  });
}

const levelOf = (name: string) => /(Easy|Medium|Normal|Hard|Expert)/.exec(name)?.[1] ?? '';
const progressOf = (match: Match) => (match.duel - 1) * 1000 + match.round;
const roundsOf = (match: Match) => match.log.filter((line) => line.startsWith('Duel ')).length;
const reachedOf = (match: Match) => `Duel ${match.duel}, round ${match.round}, first to ${DUELS_TO_WIN}`;
/** Duels won. */
const scoreOf = (match: Match, player: PlayerId) => match.players[player].duels;

/** Adds the last reveal: the cards both wizards played, what they did, and who won the round. */
function count(run: Run, match: Match) {
  if (!match.reveals) return;
  for (const player of [0, 1] as const) {
    const uses = run.uses[player];
    const { cards, did, saved: wasSaved } = match.reveals[player];
    for (const card of cards) add(uses, `Card:${getCard(card).name}`, 'Times');
    if (did === 'roll') add(uses, 'Move:Roll', 'Times');
    if (did === 'set') add(uses, 'Move:Set', 'Times');
    if (did === 'roll' && match.seen[player].status === 'overcharged') add(uses, 'Move:Overcharged', 'Times');
    if (wasSaved) add(uses, 'Card:Discharge', 'Saves');
    if (match.outcome?.kind !== 'win' || match.outcome.winner !== player) continue;
    for (const card of match.players[player].played) add(uses, `Card:${getCard(card).name}`, 'Rounds Won');
    add(uses, 'Move:Win a round', 'Times');
    add(uses, 'Move:Win a round', 'Damage', match.outcome.damage);
  }
}
