import { useEffect, useRef, useState } from 'react';
import { Arena } from '../components/Arena';
import { CardFace } from '../components/CardFace';
import { getCard } from '../data/cards';
import { canChoose, canPlay, DICE, other, TIE_DAMAGE, type Action, type Match, type PlayerId } from '../rules/match';
import type { Color, Speed } from '../savedMatch';
import { play, setSoundLevel, useSoundLevel } from '../sound';
import { addMoment, advance, newest, PACE, phasesOf, shownWizard, startPlayback, timeOf, type Moment, type Phase } from './playback';
import { useArenaSounds } from './useArenaSounds';

export const TURN_SECONDS = 60;

interface Props {
  moment: Moment;
  /** Names as shown on the board, with a bot's difficulty. */
  names: readonly [string, string];
  /** The wizard color of seat 1. */
  color: Color;
  speed: Speed;
  /** The seats played on this device. Two means people pass it back and forth. */
  controls: readonly PlayerId[];
  /** True while a sent move waits for the host's answer. */
  isLocked?: boolean;
  notice?: string;
  exit: { label: string; run: () => void };
  send: (player: PlayerId, action: Action) => void;
  /** Lets bots choose and starts the next round. Leave out when there is nothing to do, or on a guest's device. */
  onAuto?: () => void;
  onPlayAgain?: () => void;
}

export function MatchTable({ moment, names, color, speed, controls, isLocked = false, notice, exit, send, onAuto, onPlayAgain }: Props) {
  const [saved, setPlayback] = useState(() => startPlayback(moment));
  let playback = saved;
  if (moment.seq > newest(saved).seq) {
    playback = addMoment(saved, moment);
    setPlayback(playback);
  }
  const { queue: [{ match, seq }], at } = playback;
  const phase = phasesOf(match)[at]!;
  const isBehind = playback.queue.length > 1;
  const isWaiting = phase === 'choose' && !isBehind;

  const choosing = isWaiting ? controls.filter((player) => canChoose(match, player)) : [];
  const chooser = choosing[0] ?? null;
  const isSharing = controls.length === 2;
  // Hands are secret, so with two people each confirms they hold the device first.
  const [holder, setHolder] = useState<PlayerId | null>(null);
  const isHandHidden = isSharing && holder !== chooser;

  useEffect(() => {
    if (phase === 'choose' && !isBehind) return undefined;
    const timer = setTimeout(() => setPlayback(advance), phase === 'choose' ? 0 : timeOf(phase, speed));
    return () => clearTimeout(timer);
  }, [match.stage, phase, isBehind, speed]);

  useEffect(() => {
    if (!isWaiting || !onAuto) return undefined;
    // A bot answers at once while a person is still choosing. Otherwise leave a moment to look.
    const wait = chooser !== null ? 0 : match.duelEnd !== null ? 1200 : 450;
    const timer = setTimeout(onAuto, wait * PACE[speed]);
    return () => clearTimeout(timer);
  }, [seq, isWaiting, onAuto !== undefined]);

  useArenaSounds(match, phase, controls, isHandHidden ? null : chooser);

  const seconds = useCountdown(TURN_SECONDS, chooser === null ? null : `${match.stage}-${chooser}`, () => {
    if (chooser !== null && !isLocked) send(chooser, { type: 'set' });
  });

  const viewer: PlayerId = isSharing ? 0 : controls[0] ?? 0;
  const handOf = chooser ?? viewer;
  const me = match.players[handOf];
  const isActive = chooser !== null && !isHandHidden && !isLocked;
  const act = (action: Action) => {
    if (chooser === null) return;
    if (action.type === 'card') play('card', action.card);
    else play('tap');
    send(chooser, action);
  };
  const isOver = match.winner !== null && phase === 'choose';
  const die = `${me.dice === 2 ? '2 ' : ''}d${DICE[me.die]!}`;
  const enemy = match.players[other(handOf)];

  return (
    <main className="game">
      <header className="row">
        <button type="button" className="quiet" onClick={exit.run}>{exit.label}</button>
        <strong>Duel {match.duel}, round {match.round}</strong>
        <span className="row">
          {chooser !== null && <span className={seconds <= 10 ? 'low' : 'muted'}>{seconds}s</span>}
          <SoundButton />
        </span>
      </header>
      {notice && <p className="warning" role="status">{notice}</p>}
      <Arena match={match} phase={phase} names={names} color={color} viewer={viewer} chooser={isHandHidden ? null : chooser} />
      <p className="note" role="status">{noteFor(match, phase, names, controls, isHandHidden ? null : chooser, isLocked)}</p>
      {isOver ? (
        <div className="halves">
          <button type="button" onClick={exit.run}>{exit.label}</button>
          {onPlayAgain
            ? <button type="button" className="primary" onClick={onPlayAgain}>Play again</button>
            : <p className="muted center">The host can start another match.</p>}
        </div>
      ) : controls.length > 0 && (isSharing && (chooser === null || isHandHidden) ? (
        <div className="pass">
          {chooser !== null && <button type="button" className="primary" onClick={() => { play('tap'); setHolder(chooser); }}>I'm {match.names[chooser]}. Show my cards</button>}
        </div>
      ) : (
        <>
          <ul className="hand" aria-label="Your hand">
            {me.hand.map((id, index) => (
              <li key={`${match.duel}-${match.round}-${me.played.length}-${index}`}>
                <button type="button" className={`card ${getCard(id).kind}`} disabled={!isActive || !canPlay(me, id)} onClick={() => act({ type: 'card', card: id })}>
                  <CardFace card={getCard(id)} />
                </button>
              </li>
            ))}
          </ul>
          <div className="choices">
            <button type="button" className="primary" disabled={!isActive} onClick={() => act({ type: 'roll' })}>Roll {die}</button>
            <button type="button" className="set-button" disabled={!isActive} onClick={() => act({ type: 'set' })}>Set at {shownWizard(match, handOf, phase, true).power}</button>
          </div>
          <p className="muted center">Deck {me.deck.length}, discard {me.discard.length}. Enemy holds {enemy.hand.length} {enemy.hand.length === 1 ? 'card' : 'cards'}.</p>
        </>
      ))}
      <details className="log">
        <summary>Game log</summary>
        {/* Until a reveal has been played back, its lines would give it away. */}
        {phase === 'choose' ? <ol reversed>{[...match.log].reverse().map((line, i) => <li key={match.log.length - i}>{line}</li>)}</ol> : <p className="muted">Updating after this roll</p>}
      </details>
    </main>
  );
}

function noteFor(match: Match, phase: Phase, names: readonly [string, string], controls: readonly PlayerId[], chooser: PlayerId | null, isLocked: boolean): string {
  const { outcome, duelEnd, winner, reveals } = match;
  const you = controls.length === 1 ? controls[0]! : null;
  const plain = match.names;
  if (phase === 'start') return match.players.some((p) => p.max > 12) ? 'New round. Hex raises both maxes to 16.' : 'New round.';
  if (phase === 'cards') return 'Cards are revealed!';
  if (phase === 'roll') return 'Rolling…';
  if (phase === 'land') {
    const events = ([0, 1] as const).flatMap((p) => {
      const reveal = reveals![p];
      const wizard = match.seen[p];
      if (reveal.did === 'waited') return [];
      const who = p === you ? 'You' : plain[p];
      const s = p === you ? '' : 's';
      if (wizard.status === 'overcharged') return [`${who} overcharge${s}!`];
      if (reveal.saved) return [`${who} discharge${s} the extra energy.`];
      return wizard.status === 'set' ? [`${who} set${s} at ${wizard.power}.`] : [];
    });
    return events.join(' ') || 'The beams clash.';
  }
  if (outcome && (phase === 'result' || duelEnd === null)) {
    if (outcome.kind === 'tie') return `A tie! You each lose ${TIE_DAMAGE} Health.`;
    if (outcome.kind === 'both-overcharged') return `Both overcharged. You each lose ${TIE_DAMAGE} Health.`;
    const loser = other(outcome.winner);
    return `${outcome.winner === you ? 'You win' : `${plain[outcome.winner]} wins`} the round. ${loser === you ? 'You lose' : `${plain[loser]} loses`} ${outcome.damage} Health.`;
  }
  if (duelEnd === 'tie') return 'Both wizards fall. This duel is a tie, so play another.';
  if (duelEnd !== null) return `${duelEnd === you ? 'You win' : `${plain[duelEnd]} wins`} the ${winner === null ? 'duel' : 'match'}!`;
  if (isLocked) return 'Sending your choice…';
  if (chooser !== null) {
    const foe = match.seen[other(chooser)];
    if (foe.status === 'set') return `${plain[other(chooser)]} is set at ${foe.power}. Beat it or tie it.`;
    if (foe.status === 'overcharged') return `${plain[other(chooser)]} overcharged. Set to win the round.`;
    return 'Play any cards, then roll or Set.';
  }
  const waitingFor = ([0, 1] as const).filter((p) => canChoose(match, p));
  if (controls.length === 2 && waitingFor.length > 0) return `Pass the device to ${plain[waitingFor[0]!]}.`;
  return waitingFor.length === 1 ? `${names[waitingFor[0]!]} is choosing…` : 'Choosing…';
}

function SoundButton() {
  const level = useSoundLevel();
  // Turning sound back on returns to the volume it had.
  const last = useRef<'quiet' | 'normal'>('normal');
  if (level !== 'off') last.current = level;
  return (
    <button type="button" className="quiet" aria-pressed={level !== 'off'} onClick={() => setSoundLevel(level === 'off' ? last.current : 'off')}>
      {level === 'off' ? 'Sound off' : 'Sound on'}
    </button>
  );
}

/** Counts down while `key` stays the same. Null stops it. */
function useCountdown(from: number, key: string | null, onEnd: () => void): number {
  const [left, setLeft] = useState(from);
  const end = useRef(onEnd);
  end.current = onEnd;
  useEffect(() => {
    setLeft(from);
    if (key === null) return undefined;
    const deadline = Date.now() + from * 1000;
    let shown = from;
    const timer = setInterval(() => {
      const now = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (now === shown) return;
      shown = now;
      setLeft(now);
      if (now > 0 && now <= 5) play('clock');
      if (now === 0) { clearInterval(timer); end.current(); }
    }, 250);
    return () => clearInterval(timer);
  }, [from, key]);
  return left;
}
