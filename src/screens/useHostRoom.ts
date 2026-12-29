import { useEffect, useRef, useState } from 'react';
import {
  cleanUpOnDisconnect, closeRoom, createRoom, publishInfo, publishListing, watchMembers, type Member, type RoomInfo
} from '../net/rooms';
import { watchConnected } from '../net/store';

const LISTING_REFRESH = 5 * 60_000;

export interface HostRoom {
  key: string | null;
  isOpening: boolean;
  problem: string;
  members: readonly Member[];
  open: () => void;
  close: () => void;
}

/** The host's online lobby: opening it, keeping it listed, and closing it when they leave the screen. */
export function useHostRoom(info: RoomInfo, isPublic: boolean): HostRoom {
  const [room, setRoom] = useState<{ key: string; uid: string } | null>(null);
  const [isOpening, setOpening] = useState(false);
  const [problem, setProblem] = useState('');
  const [members, setMembers] = useState<readonly Member[]>([]);
  const { hostName, status, seat2 } = info;
  const isListed = isPublic && status === 'open' && !seat2;

  const isMounted = useRef(true);
  useEffect(() => {
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, []);

  const open = () => {
    setOpening(true);
    setProblem('');
    createRoom()
      .then((created) => {
        if (isMounted.current) setRoom(created);
        else closeRoom(created.key).catch(console.error);
      })
      .catch((error: unknown) => {
        console.error(error);
        setProblem('Could not open an online lobby. Check your internet connection and try again.');
      })
      .finally(() => setOpening(false));
  };

  useEffect(() => {
    if (!room) return;
    const stop = watchMembers(room.key, setMembers);
    return () => {
      stop();
      setMembers([]);
      closeRoom(room.key).catch(console.error);
    };
  }, [room]);

  useEffect(() => {
    if (!room) return;
    const publish = () => {
      publishInfo(room.key, { hostName, status, seat2 }).catch(console.error);
      publishListing(room.key, room.uid, isListed ? hostName : null).catch(console.error);
    };
    // Runs now and after every reconnect.
    const stop = watchConnected(() => { cleanUpOnDisconnect(room.key).then(publish).catch(console.error); });
    const timer = setInterval(publish, LISTING_REFRESH);
    return () => {
      stop();
      clearInterval(timer);
    };
  }, [room, hostName, status, seat2, isListed]);

  return { key: room?.key ?? null, isOpening, problem, members, open, close: () => setRoom(null) };
}
