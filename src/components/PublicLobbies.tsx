import { useEffect, useState, type FormEvent } from 'react';
import { cleanKey, listLobbies, type Listing } from '../net/rooms';

const goTo = (key: string) => { window.location.hash = `room-${key}`; };

/** Joining a lobby by key, or from the public list. */
export function PublicLobbies() {
  const [typed, setTyped] = useState('');
  const [isBadKey, setBadKey] = useState(false);
  const [lobbies, setLobbies] = useState<readonly Listing[] | 'loading' | 'failed'>('loading');

  const refresh = () => {
    setLobbies('loading');
    listLobbies().then(setLobbies).catch((error: unknown) => {
      console.error(error);
      setLobbies('failed');
    });
  };
  useEffect(refresh, []);

  const search = (event: FormEvent) => {
    event.preventDefault();
    const key = cleanKey(typed);
    if (key) goTo(key);
    else setBadKey(true);
  };

  return (
    <>
      <form className="row" onSubmit={search}>
        <input aria-label="Lobby key" placeholder="Lobby key" autoComplete="off" autoCapitalize="characters" maxLength={9}
          value={typed} onChange={(e) => { setTyped(e.target.value); setBadKey(false); }} />
        <button type="submit" disabled={!typed.trim()}>Search Lobby</button>
      </form>
      {isBadKey && <p className="warning" role="alert">A lobby key has 6 letters and numbers, like ABC-234.</p>}
      <div className="row">
        <h2>Waiting public lobbies</h2>
        <button type="button" className="quiet" disabled={lobbies === 'loading'} onClick={refresh}>Refresh</button>
      </div>
      {lobbies === 'loading' && <p className="panel muted" role="status">Looking for lobbies</p>}
      {lobbies === 'failed' && <p className="panel muted" role="status">Online play can't be reached right now. You can still play bots or share a device.</p>}
      {Array.isArray(lobbies) && lobbies.length === 0 && <p className="panel muted">Nobody is waiting. Create a lobby and make it public.</p>}
      {Array.isArray(lobbies) && (lobbies as readonly Listing[]).map(({ key, hostName }) => (
        <div key={key} className="panel row">
          <strong>{hostName}</strong>
          <button type="button" onClick={() => goTo(key)}>Join</button>
        </div>
      ))}
    </>
  );
}
