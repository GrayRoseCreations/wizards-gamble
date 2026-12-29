import { useState } from 'react';
import { PublicLobbies } from '../components/PublicLobbies';
import { RulesDialog } from '../components/RulesDialog';
import { Sprite } from '../components/Sprite';
import { SuggestionDialog } from '../components/SuggestionDialog';

export function MainScreen({ onOpenSettings }: { onOpenSettings: () => void }) {
  const [open, setOpen] = useState<'rules' | 'suggestion' | null>(null);
  const close = () => setOpen(null);
  return (
    <main className="page">
      <header className="row">
        <a className="button quiet" href="https://grayrosecreations.github.io/game-hub/">Game Hub</a>
        <span className="muted">GrayRose Creations Games</span>
      </header>
      <div className="poster">
        <svg viewBox="0 0 350 292" preserveAspectRatio="none" aria-hidden="true">
          <path d="M217 0H350V292H133L189 169L154 158Z" fill="#a82638" />
          <path d="M217 0L154 158L189 169L133 292" fill="none" stroke="#fff3d6" strokeWidth="7" />
        </svg>
        <h1>Wizard's<br />Gamble</h1>
        <Sprite name="wizards/blue-idle" className="left" />
        <Sprite name="wizards/red-idle" className="right" />
      </div>
      <p className="center">Roll to charge your power. Stop before you overcharge.</p>
      <a className="button primary" href="#lobby">Create Lobby</a>
      <div className="thirds">
        <button type="button" onClick={() => setOpen('rules')}>Rules</button>
        <button type="button" onClick={onOpenSettings}>Settings</button>
        <button type="button" onClick={() => setOpen('suggestion')}>Suggestion</button>
      </div>
      <PublicLobbies />
      {open === 'rules' && <RulesDialog onClose={close} />}
      {open === 'suggestion' && <SuggestionDialog onClose={close} />}
    </main>
  );
}
