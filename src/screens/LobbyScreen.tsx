import { useState } from 'react';
import { clearMatch, cleanName, showKey } from '../net/rooms';
import { Sprite } from '../components/Sprite';
import { LEVELS, pickNames, type Level } from '../rules/bots';
import { newMatch } from '../rules/match';
import { loadMatch, otherColor, saveMatch, type Color, type SavedMatch, type Seat, type Speed } from '../savedMatch';
import { HostMatch } from './HostMatch';
import { useHostRoom } from './useHostRoom';

type BotChoice = Level | 'surprise';
type SeatChoice = 'open' | 'local' | 'bot';
interface OnlineMatch { first: SavedMatch; guest: string | null }

const randomOf = <T,>(items: readonly T[]) => items[Math.floor(Math.random() * items.length)]!;
const distinct = (guest: string, host: string) => (guest === host ? `${guest.slice(0, 22)} 2` : guest);

export function LobbyScreen({ name, onOpenSettings }: { name: string; onOpenSettings: () => void }) {
  const [color, setColor] = useState<Color>('blue');
  const [isPublic, setPublic] = useState(false);
  const [spectating, setSpectating] = useState(false);
  const [seat2, setSeat2] = useState<SeatChoice>('open');
  const [levels, setLevels] = useState<[BotChoice, BotChoice]>(['surprise', 'surprise']);
  const [speed, setSpeed] = useState<Speed>('normal');
  const [ready, setReady] = useState(false);
  const [unfinished] = useState(loadMatch);
  const [online, setOnline] = useState<OnlineMatch | null>(null);
  const [copied, setCopied] = useState(false);

  const hostName = cleanName(name);
  const [seat2Name, setSeat2Name] = useState('');
  const room = useHostRoom({
    hostName: spectating ? 'Bot (hidden)' : hostName,
    status: online ? 'playing' : 'open',
    seat2: seat2 === 'bot' ? 'Bot (hidden)' : seat2 === 'local' ? 'Player 2' : seat2Name
  }, isPublic);

  // The first person to join takes an open seat. Anyone after that watches.
  const guest = seat2 === 'open' ? room.members[0] : undefined;
  const guestName = guest?.name ?? '';
  if (guestName !== seat2Name) setSeat2Name(guestName);
  const watchers = room.members.length - (guest ? 1 : 0);

  const seatsFilled = seat2 !== 'open' || guest !== undefined;
  const isWaitingForGuest = guest !== undefined && !guest.isReady;
  const canStart = seatsFilled && (ready || spectating) && !isWaitingForGuest;

  const fillSeat2 = (seat: SeatChoice) => { setSeat2(seat); setReady(false); };

  const start = () => {
    const bot = (level: BotChoice): Seat => (level === 'surprise' ? randomOf(LEVELS) : level);
    const seats: [Seat, Seat] = [spectating ? bot(levels[0]) : 'human', seat2 === 'bot' ? bot(levels[1]) : 'human'];
    const picked = pickNames(seats, Math.random);
    // Two people sharing a device pass it around, which only works without an online audience.
    if (room.members.length === 0 || seat2 === 'local') {
      saveMatch({ match: newMatch(Math.random, picked), seats, speed, color });
      window.location.hash = 'game';
      return;
    }
    const names: [string, string] = [spectating ? picked[0] : hostName, guest ? distinct(guest.name, hostName) : picked[1]];
    setOnline({ first: { match: newMatch(Math.random, names), seats, speed, color }, guest: guest?.uid ?? null });
  };

  if (online && room.key) {
    const key = room.key;
    return (
      <HostMatch
        roomKey={key} firstMatch={online.first} guest={online.guest} members={room.members}
        onExit={() => {
          clearMatch(key).catch(console.error);
          setOnline(null);
          setReady(false);
        }}
      />
    );
  }

  const copyLink = async () => {
    const link = new URL(`#room-${room.key}`, window.location.href).href;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      window.prompt('Copy this link:', link);
    }
  };

  const seat2Text = seat2 === 'bot' ? 'Bot' : seat2 === 'local' ? 'Player 2, this device'
    : guest ? `${guest.name}, ${guest.isReady ? 'ready' : 'not ready yet'}` : 'Waiting for player';

  const levelPicker = (index: 0 | 1, label: string) => (
    <label className="row">
      {label}
      <select value={levels[index]} onChange={(e) => setLevels(levels.map((l, i) => (i === index ? e.target.value : l)) as [BotChoice, BotChoice])}>
        <option value="surprise">Surprise me</option>
        {LEVELS.map((level) => <option key={level} value={level}>{level[0]!.toUpperCase() + level.slice(1)}</option>)}
      </select>
    </label>
  );

  return (
    <main className="page">
      <header className="row">
        <a className="button quiet" href="#main">Leave</a>
        <h1 className="title small">Lobby</h1>
        <button type="button" className="quiet" onClick={onOpenSettings}>Settings</button>
      </header>
      {room.key ? (
        <>
          <div className="panel row">
            <div><p className="muted">Lobby key</p><p><strong className="room-key">{showKey(room.key)}</strong></p></div>
            <button type="button" onClick={copyLink}>{copied ? 'Copied' : 'Copy invite link'}</button>
          </div>
          <div className="halves">
            <button type="button" aria-pressed={isPublic} onClick={() => setPublic(!isPublic)}>{isPublic ? 'Public' : 'Private'}</button>
            <button type="button" className="quiet" onClick={() => { room.close(); setCopied(false); }}>Close online lobby</button>
          </div>
          <p className="muted">{isPublic ? 'Listed on the main page.' : 'Only people with the key or link can join.'} Keep this page open. Your device runs the match.</p>
        </>
      ) : (
        <button type="button" disabled={room.isOpening} onClick={room.open}>
          {room.isOpening ? 'Opening' : 'Invite someone online'}
        </button>
      )}
      {room.problem && <p className="warning" role="alert">{room.problem}</p>}
      <h2>{spectating ? 'The wizards' : 'Pick your wizard'}</h2>
      <div className="halves">
        {(['blue', 'red'] as const).map((choice) => (
          <button key={choice} type="button" className={`seat ${choice}`} aria-pressed={choice === color} onClick={() => setColor(choice)}>
            <Sprite name={`wizards/${choice}-idle`} />
            <strong>{choice === 'blue' ? 'Blue wizard' : 'Red wizard'}</strong>
            <span>{choice === color ? (spectating ? 'Bot' : 'You') : seat2Text}</span>
          </button>
        ))}
      </div>
      <div className="panel stack">
        {seat2 === 'open' && !guest && <p>Who will you duel?</p>}
        {seat2 === 'open' && !guest && (
          <div className="halves">
            <button type="button" onClick={() => fillSeat2('bot')}>Add bot</button>
            <button type="button" onClick={() => fillSeat2('local')}>Share device</button>
          </div>
        )}
        {spectating && levelPicker(0, otherColor(color) === 'red' ? 'Blue bot' : 'Red bot')}
        {seat2 === 'bot' && levelPicker(1, spectating ? (color === 'blue' ? 'Red bot' : 'Blue bot') : 'Bot difficulty')}
        {seat2 !== 'open' && !spectating && <button type="button" className="quiet" onClick={() => fillSeat2('open')}>Choose a different opponent</button>}
        <button type="button" className="quiet" onClick={() => { fillSeat2(spectating ? 'open' : 'bot'); setSpectating(!spectating); }}>
          {spectating ? 'Play instead' : 'Watch two bots'}
        </button>
        {watchers > 0 && <p className="muted">{watchers} watching</p>}
      </div>
      <label className="panel row">
        Speed (this match)
        <select value={speed} onChange={(e) => setSpeed(e.target.value as Speed)}>
          <option value="slow">Slow</option>
          <option value="normal">Normal</option>
          <option value="fast">Fast</option>
        </select>
      </label>
      <p className="muted center">Best 2 of 3 duels. 10 Health each duel.</p>
      {seat2 === 'bot' && <p className="muted center">You'll find out which bot you got when the match starts.</p>}
      <div className="spacer" />
      {!spectating && (
        <button type="button" aria-pressed={ready} disabled={!seatsFilled} onClick={() => setReady(!ready)}>
          {ready ? 'Ready. Tap to undo' : 'Ready'}
        </button>
      )}
      <button type="button" className="primary" disabled={!canStart} onClick={start}>Start match</button>
      {isWaitingForGuest && <p className="muted center" role="status">Waiting for {guest.name} to tap Ready.</p>}
      {unfinished && unfinished.match.winner === null && <a className="center" href="#game">Continue your match</a>}
    </main>
  );
}
