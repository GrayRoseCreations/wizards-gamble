import { useEffect, useRef, useState } from 'react';
import { sendView, watchMoves, type Member } from '../net/rooms';
import { watchConnected } from '../net/store';
import { applyRemoteMove, turnIdOf, viewFor } from '../net/view';
import { autoStep } from '../rules/bots';
import { act, canChoose, newMatch, type Match } from '../rules/match';
import { boardNames, type SavedMatch } from '../savedMatch';
import { MatchTable, TURN_SECONDS } from './MatchTable';
import { needsAuto } from './needsAuto';
import { playbackTime, type Moment } from './playback';

/** Extra time for a guest's connection before the host sets for them. */
const GRACE = 10_000;

interface Props {
  roomKey: string;
  firstMatch: SavedMatch;
  /** The person in seat 2, or null when a bot has it. */
  guest: string | null;
  members: readonly Member[];
  onExit: () => void;
}

/** An online match on the host's device, which runs the rules for everyone. */
export function HostMatch({ roomKey, firstMatch: { match: firstMatch, seats, speed, color }, guest, members, onExit }: Props) {
  // Part of every turn's name, so moves left over from an earlier match in this lobby never fit.
  const [epoch] = useState(Date.now);
  const [moment, setMoment] = useState<Moment>({ match: firstMatch, seq: 1 });
  const [errors, setErrors] = useState<Readonly<Record<string, string>>>({});
  const { match, seq } = moment;
  const names = boardNames(match, seats);

  // Moves arrive outside of rendering, so they need the newest match.
  const latest = useRef(moment);
  const update = (next: Match) => {
    latest.current = { match: next, seq: latest.current.seq + 1 };
    setMoment(latest.current);
    setErrors({});
  };

  useEffect(() => watchMoves(roomKey, (moves) => {
    for (const { uid, turnId, action } of moves) {
      if (uid !== guest || turnId !== turnIdOf(latest.current.match, 1, epoch)) continue;
      try {
        update(applyRemoteMove(latest.current.match, 1, action, Math.random));
      } catch (error) {
        console.error(error);
        setErrors({ [uid]: 'That move is not allowed. Try another.' });
      }
    }
  }), [roomKey, guest]);

  // The guest's own device sets when their time runs out. This covers a guest who is gone.
  const isGuestChoosing = guest !== null && canChoose(match, 1);
  useEffect(() => {
    if (!isGuestChoosing) return undefined;
    const timer = setTimeout(() => {
      if (canChoose(latest.current.match, 1)) update(act(latest.current.match, 1, { type: 'set' }, Math.random));
    }, playbackTime(match, speed) + TURN_SECONDS * 1000 + GRACE);
    return () => clearTimeout(timer);
  }, [match.stage, isGuestChoosing]);

  // The server clears the views if this connection drops, so they are sent again after each reconnect.
  const [connections, setConnections] = useState(0);
  useEffect(() => watchConnected(() => setConnections((count) => count + 1)), []);

  // Everyone gets their own view, including people who join late.
  const version = useRef(0);
  const audience = members.map((member) => member.uid).join();
  useEffect(() => {
    version.current++;
    for (const uid of audience ? audience.split(',') : []) {
      const seat = uid === guest ? 1 : null;
      sendView(roomKey, uid, {
        version: version.current, seq, turnId: turnIdOf(match, 1, epoch), match: viewFor(match, seat), seat, names, color, speed, error: errors[uid] ?? ''
      }).catch(console.error);
    }
  }, [seq, errors, audience, roomKey, guest, connections]);

  const isGuestAway = guest !== null && !members.some((member) => member.uid === guest);
  return (
    <MatchTable
      moment={moment} names={names} color={color} speed={speed}
      controls={seats[0] === 'human' ? [0] : []}
      notice={isGuestAway ? `${match.names[1]} is disconnected. They set automatically when their time runs out.` : undefined}
      exit={{ label: 'Lobby', run: onExit }}
      send={(player, action) => update(act(latest.current.match, player, action, Math.random))}
      onAuto={needsAuto(match, seats) ? () => { const next = autoStep(latest.current.match, seats, Math.random); if (next) update(next); } : undefined}
      onPlayAgain={() => update(newMatch(Math.random, match.names, undefined, match.stage))}
    />
  );
}
