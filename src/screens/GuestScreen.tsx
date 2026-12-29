import { useEffect, useRef, useState } from 'react';
import {
  cleanName, findRoom, joinRoom, leaveRoom, sendMove, showKey, watchInfo, watchView, type MatchView as View, type RoomInfo
} from '../net/rooms';
import { watchConnected } from '../net/store';
import type { Action, PlayerId } from '../rules/match';
import { MatchTable } from './MatchTable';

/** A host whose connection drops has this long to come back. */
const HOST_GRACE = 30_000;

interface Props { roomKey: string; name: string; onOpenSettings: () => void }

const goHome = () => { window.location.hash = 'main'; };

/** Someone else's online lobby, and the match played in it. */
export function GuestScreen({ roomKey, name, onOpenSettings }: Props) {
  const [uid, setUid] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const [info, setInfo] = useState<RoomInfo | null>(null);
  const [view, setView] = useState<View | null>(null);
  const [isReady, setReady] = useState(false);
  const joined = useRef(Date.now());

  useEffect(() => {
    let isCurrent = true;
    findRoom(roomKey)
      .then((found) => {
        if (!isCurrent) {
          if (found) leaveRoom(roomKey, found.uid).catch(console.error);
          return;
        }
        if (found) setUid(found.uid);
        else setProblem('There is no open lobby with that key.');
      })
      .catch((error: unknown) => {
        console.error(error);
        if (isCurrent) setProblem('Could not connect. Check your internet connection and try again.');
      });
    return () => { isCurrent = false; };
  }, [roomKey]);

  useEffect(() => {
    if (!uid) return;
    const join = () => { joinRoom(roomKey, uid, cleanName(name), isReady, joined.current).catch(console.error); };
    // Runs now and after every reconnect.
    return watchConnected(join);
  }, [roomKey, uid, name, isReady]);

  useEffect(() => {
    if (!uid) return;
    let closing: ReturnType<typeof setTimeout> | undefined;
    const stopInfo = watchInfo(roomKey, (next) => {
      clearTimeout(closing);
      if (next) {
        setInfo(next);
        // Back in the lobby. The next match needs a fresh "ready".
        if (next.status === 'open') setView(null);
      } else closing = setTimeout(() => setProblem('The host closed the lobby.'), HOST_GRACE);
    });
    // The view also disappears when the host's connection drops, so keep showing the last one.
    const stopView = watchView(roomKey, uid, (next) => {
      if (!next) return;
      setView(next);
      setReady(false);
    });
    return () => {
      clearTimeout(closing);
      stopInfo();
      stopView();
      leaveRoom(roomKey, uid).catch(console.error);
    };
  }, [roomKey, uid]);

  if (problem) {
    return (
      <main className="page">
        <h1 className="title small">Lobby {showKey(roomKey)}</h1>
        <p className="panel" role="alert">{problem}</p>
        <a className="button primary" href="#main">Back to main page</a>
      </main>
    );
  }
  if (view && uid) return <GuestMatch roomKey={roomKey} uid={uid} view={view} />;

  return (
    <main className="page">
      <header className="row">
        <a className="button quiet" href="#main">Leave</a>
        <h1 className="title small">Lobby</h1>
        <button type="button" className="quiet" onClick={onOpenSettings}>Settings</button>
      </header>
      {!info ? <p className="panel" role="status">Joining lobby {showKey(roomKey)}</p> : (
        <>
          <div className="panel"><p className="muted">Lobby key</p><p><strong>{showKey(roomKey)}</strong></p></div>
          <div className="panel"><p className="muted">Seat 1</p><p><strong>{info.hostName}</strong></p></div>
          <div className="panel"><p className="muted">Seat 2</p><p><strong>{info.seat2 || 'Waiting for player'}</strong></p></div>
          <div className="spacer" />
          <button type="button" className={isReady ? undefined : 'primary'} aria-pressed={isReady} onClick={() => setReady(!isReady)}>
            {isReady ? 'Ready. Tap to undo' : 'Ready'}
          </button>
          <p className="muted center" role="status">
            {isReady ? `Waiting for ${info.hostName} to start the match.` : 'Tap Ready when you want to play.'}
          </p>
        </>
      )}
    </main>
  );
}

function GuestMatch({ roomKey, uid, view }: { roomKey: string; uid: string; view: View }) {
  const { match, seq, turnId, seat, version, names, color, speed, error } = view;
  // After sending a move, wait for the host's answer before allowing another.
  const [sentVersion, setSentVersion] = useState(-1);
  const send = (_player: PlayerId, action: Action) => {
    setSentVersion(version);
    sendMove(roomKey, uid, turnId, action).catch((problem: unknown) => {
      console.error(problem);
      setSentVersion(-1);
    });
  };
  return (
    <MatchTable
      moment={{ match, seq }} names={names} color={color} speed={speed}
      controls={seat === null ? [] : [seat]}
      isLocked={sentVersion === version}
      notice={error || (seat === null ? 'You are watching.' : undefined)}
      exit={{ label: 'Leave', run: goHome }}
      send={send}
    />
  );
}
