import type { Action, Match, PlayerId } from '../rules/match';
import type { Color, Speed } from '../savedMatch';
import { erase, eraseOnDisconnect, holdConnection, read, releaseConnection, signIn, watch, withTimeout, write } from './store';

/*
 * Online lobbies. The host's device runs the match. Guests send moves and receive only what they may see.
 * Values are stored as JSON text, because the database drops empty lists.
 */
const GAME = 'games/wizards-gamble';
const room = (key: string, part: string) => `${GAME}/rooms/${key}/${part}`;
const listing = (key: string) => `${GAME}/publicLobbies/${key}`;

export const MAX_NAME = 24;
// Leaves out letters and digits that look alike.
const KEY_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const KEY_LENGTH = 6;
const STALE_AFTER = 15 * 60_000;

export interface Listing { key: string; hostName: string; updated: number }
export interface Member { uid: string; name: string; isReady: boolean }
/** What guests see while they wait in the lobby. */
export interface RoomInfo { hostName: string; status: 'open' | 'playing'; seat2: string }
export interface MatchView {
  /** Goes up with everything the host sends, so guests know their move was handled. */
  version: number;
  /** Goes up only when the match changes. */
  seq: number;
  /** Names the choice this guest is making now. Their move must carry it. */
  turnId: string;
  match: Match;
  /** The host's wizard. */
  color: Color;
  /** The seat this guest plays, or null when they are watching. */
  seat: PlayerId | null;
  names: readonly [string, string];
  speed: Speed;
  error: string;
}
/** `turnId` is the choice the move answers, so a late move can't be used for a later one. */
export interface RemoteMove { uid: string; turnId: string; action: Action }

/** Reads a key however it was typed. Returns an empty string when it cannot be one. */
export function cleanKey(text: string): string {
  const key = text.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return key.length === KEY_LENGTH ? key : '';
}
export const showKey = (key: string) => `${key.slice(0, 3)}-${key.slice(3)}`;

export const cleanName = (name: string) => name.trim().slice(0, MAX_NAME) || 'Player';

const newKey = () =>
  [...crypto.getRandomValues(new Uint8Array(KEY_LENGTH))].map((byte) => KEY_LETTERS[byte % KEY_LETTERS.length]).join('');

const parse = <T,>(value: unknown): T | null => {
  try {
    return typeof value === 'string' ? (JSON.parse(value) as T) : null;
  } catch {
    return null;
  }
};

/** Signs in and runs the work. The connection stays open afterwards only if `keepIf` accepts the result. */
async function online<T>(work: (uid: string) => Promise<T>, keepIf: (result: T) => boolean): Promise<T> {
  await holdConnection();
  let isKept = false;
  try {
    const result = await withTimeout(signIn().then(work));
    isKept = keepIf(result);
    return result;
  } finally {
    if (!isKept) await releaseConnection();
  }
}

// Host

export const createRoom = () => online(async (uid) => {
  const key = newKey();
  await write(room(key, 'hostUid'), uid);
  return { key, uid };
}, () => true);

/** Has the server clean up if the host's connection drops. Needed again after each reconnect. */
export async function cleanUpOnDisconnect(key: string): Promise<void> {
  await Promise.all([listing(key), room(key, 'info'), room(key, 'views'), room(key, 'moves')].map(eraseOnDisconnect));
}

export const publishInfo = (key: string, info: RoomInfo) => write(room(key, 'info'), JSON.stringify(info));

export const publishListing = (key: string, uid: string, hostName: string | null) =>
  hostName === null ? erase(listing(key)) : write(listing(key), { hostUid: uid, hostName, players: 1, updated: Date.now() });

export const sendView = (key: string, uid: string, view: MatchView) => write(room(key, `views/${uid}`), JSON.stringify(view));

export const clearMatch = async (key: string) => {
  await Promise.all([erase(room(key, 'views')), erase(room(key, 'moves'))]);
};

export const watchMembers = (key: string, onMembers: (members: Member[]) => void) =>
  watch(room(key, 'members'), (value) => {
    const members = (value ?? {}) as Record<string, { name: string; ready: boolean; joined: number }>;
    onMembers(
      Object.entries(members)
        .sort(([, a], [, b]) => a.joined - b.joined)
        .map(([uid, { name, ready }]) => ({ uid, name: cleanName(String(name)), isReady: ready === true }))
    );
  });

export const watchMoves = (key: string, onMoves: (moves: RemoteMove[]) => void) =>
  watch(room(key, 'moves'), (value) => {
    onMoves(Object.entries((value ?? {}) as Record<string, unknown>).flatMap(([uid, text]) => {
      const move = parse<{ turnId: string; action: Action }>(text);
      return move ? [{ uid, ...move }] : [];
    }));
  });

export async function closeRoom(key: string): Promise<void> {
  await Promise.all([erase(listing(key)), erase(room(key, 'info')), erase(room(key, 'members')), clearMatch(key)]);
  // Last, because the rules only let the room's host erase the rest.
  await erase(room(key, 'hostUid'));
  await releaseConnection();
}

// Guests

/** Finds a lobby and signs in. Returns null when there is no open lobby with that key. */
export const findRoom = (key: string) =>
  online(async (uid) => ((await read(room(key, 'info'))) ? { uid } : null), (found) => found !== null);

/** Also used after a reconnect, and when the player's readiness changes. */
export async function joinRoom(key: string, uid: string, name: string, isReady: boolean, joined: number): Promise<void> {
  await eraseOnDisconnect(room(key, `members/${uid}`));
  await write(room(key, `members/${uid}`), { name, ready: isReady, joined });
}

export async function leaveRoom(key: string, uid: string): Promise<void> {
  await erase(room(key, `members/${uid}`));
  await releaseConnection();
}

export const watchInfo = (key: string, onInfo: (info: RoomInfo | null) => void) =>
  watch(room(key, 'info'), (value) => onInfo(parse<RoomInfo>(value)));

export const watchView = (key: string, uid: string, onView: (view: MatchView | null) => void) =>
  watch(room(key, `views/${uid}`), (value) => onView(parse<MatchView>(value)));

export const sendMove = (key: string, uid: string, turnId: string, action: Action) =>
  write(room(key, `moves/${uid}`), JSON.stringify({ turnId, action }));

/** Public lobbies that are waiting for a player, newest first. */
export const listLobbies = () => online(async (): Promise<Listing[]> => {
  const lobbies = ((await read(`${GAME}/publicLobbies`)) ?? {}) as Record<string, Omit<Listing, 'key'>>;
  return Object.entries(lobbies)
    .map(([key, { hostName, updated }]) => ({ key, hostName: cleanName(String(hostName)), updated }))
    .filter((lobby) => Date.now() - lobby.updated < STALE_AFTER)
    .sort((a, b) => b.updated - a.updated);
}, () => false);
