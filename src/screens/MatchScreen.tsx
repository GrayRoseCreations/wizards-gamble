import { useState } from 'react';
import { autoStep, pickNames } from '../rules/bots';
import { act, newMatch, type Match, type PlayerId } from '../rules/match';
import { boardNames, loadMatch, saveMatch, type SavedMatch } from '../savedMatch';
import { MatchTable } from './MatchTable';
import { needsAuto } from './needsAuto';

const goToLobby = () => { window.location.hash = 'lobby'; };

/** A match played on this device only. */
export function MatchScreen() {
  const [saved, setSaved] = useState(loadMatch);
  if (!saved) return <main className="page"><p>There is no match to show.</p><a className="button primary" href="#lobby">Go to the lobby</a></main>;
  return <LocalMatch saved={saved} onChange={(next) => { saveMatch(next); setSaved(next); }} />;
}

function LocalMatch({ saved, onChange }: { saved: SavedMatch; onChange: (next: SavedMatch) => void }) {
  const { match, seats, speed, color } = saved;
  const [seq, setSeq] = useState(0);
  const update = (next: Match) => {
    onChange({ ...saved, match: next });
    setSeq(seq + 1);
  };
  return (
    <MatchTable
      moment={{ match, seq }} names={boardNames(match, seats)} color={color} speed={speed}
      controls={([0, 1] as const).filter((player: PlayerId) => seats[player] === 'human')}
      exit={{ label: 'Lobby', run: goToLobby }}
      send={(player, action) => update(act(match, player, action, Math.random))}
      onAuto={needsAuto(match, seats) ? () => { const next = autoStep(match, seats, Math.random); if (next) update(next); } : undefined}
      onPlayAgain={() => update(newMatch(Math.random, pickNames(seats, Math.random), undefined, match.stage))}
    />
  );
}
