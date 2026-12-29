import { useEffect, useRef } from 'react';
import { DICE, type Match, type PlayerId } from '../rules/match';
import { bustChance } from '../rules/odds';
import { playLater, type Sounds } from '../audio/sounds';
import { shownWizard, type Phase } from './playback';

/** Plays the sounds that go with each phase. Your own cards sound when you tap them, so they stay quiet here. */
export function useArenaSounds(match: Match, phase: Phase, controls: readonly PlayerId[], chooser: PlayerId | null): void {
  const dice = useRef<string[]>([]);
  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    const say = <K extends keyof Sounds>(wait: number, name: K, ...args: Parameters<Sounds[K]>) => { timers.push(playLater(wait, name, ...args)); };
    const { reveals, outcome, duelEnd } = match;
    const players = [0, 1] as const;
    if (phase === 'start') say(0, 'roundStart');
    if (phase === 'cards') {
      let wait = 0;
      for (const p of players) if (!controls.includes(p)) for (const card of reveals![p].cards) { say(wait, 'card', card); wait += 260; }
    }
    if (phase === 'start' || phase === 'cards') {
      for (const p of players) {
        const { die, dice: count } = match.seen[p];
        const [oldDie, oldCount] = (dice.current[p] ?? `${die}-${count}`).split('-').map(Number) as [number, number];
        if (die > oldDie || count > oldCount) say(300, 'dieGrows');
        else if (die < oldDie) say(300, 'dieShrinks');
        dice.current[p] = `${die}-${count}`;
      }
    }
    for (const p of players) {
      const reveal = reveals?.[p];
      const wizard = match.seen[p];
      const sides = DICE[wizard.die]!;
      // The second wizard follows a moment later, so both can be heard.
      const wait = p * 110;
      if (phase === 'roll' && reveal?.did === 'roll') say(wait, 'roll', sides, wizard.dice);
      if (phase === 'land' && reveal && reveal.did !== 'waited') {
        if (reveal.did === 'roll') { say(wait / 2, 'land', sides); if (wizard.dice === 2) say(wait / 2 + 90, 'land', sides); }
        if (wizard.status === 'overcharged') say(120 + wait, 'bust');
        else if (reveal.saved) say(120 + wait, 'card', 'discharge');
        else if (wizard.status === 'set') say(120 + wait, 'set');
        else say(60 + wait, 'beam', sides, wizard.power);
      }
    }
    if (phase === 'result' && outcome) {
      if (outcome.kind === 'tie') { say(0, 'tie'); say(130, 'hit'); }
      else say(150, outcome.kind === 'win' && shownWizard(match, outcome.winner, phase, false).onFire ? 'fireHit' : 'hit');
    }
    if (phase === 'shrug') say(0, 'shrug');
    if (phase === 'duel') {
      const isLost = duelEnd !== 'tie' && controls.length === 1 && controls[0] !== duelEnd;
      say(0, duelEnd === 'tie' ? 'duelTie' : isLost ? 'defeat' : 'victory');
    }
    return () => timers.forEach(clearTimeout);
  }, [match.stage, phase]);

  // The staff's tremble, each time the danger changes while you choose.
  const danger = phase === 'choose' && chooser !== null && match.players[chooser].power > 0 ? bustChance(match.players[chooser]) : 0;
  useEffect(() => {
    if (danger === 0) return undefined;
    const timer = playLater(250, 'danger', danger);
    return () => clearTimeout(timer);
  }, [match.stage, danger]);
}
