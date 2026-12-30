import type { FirebaseOptions } from 'firebase/app';
import type { Auth } from 'firebase/auth';
import type { Database } from 'firebase/database';

/*
 * The only file that talks to Firebase. All games on the Game Hub share one project, so they share one player login.
 * The project's public web settings are published by Killer Escape. Nothing in them is secret: access is decided by
 * the database rules, which are kept in database.rules.json in the Killer Escape repo.
 */
const CONFIG_URL = '/killer-escape/firebase-config.json';
const TIMEOUT = 10_000;

interface Connection { auth: Auth; database: Database }

let connection: Promise<Connection> | null = null;

function connect(): Promise<Connection> {
  connection ??= openConnection().catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}

async function openConnection(): Promise<Connection> {
  const response = await fetch(CONFIG_URL);
  if (!response.ok) throw new Error('Online play is not set up yet.');
  const config = (await response.json()) as FirebaseOptions;
  const [{ initializeApp }, { getAuth }, { getDatabase }] = await Promise.all([
    import('firebase/app'), import('firebase/auth'), import('firebase/database')
  ]);
  const app = initializeApp(config);
  return { auth: getAuth(app), database: getDatabase(app) };
}

/** Fails after a while, so a server that never answers does not freeze the screen. */
export function withTimeout<T>(work: Promise<T>): Promise<T> {
  return Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('The server did not answer.')), TIMEOUT))
  ]);
}

/** Signs the player in, without an account unless they chose Google. Returns their id. */
export async function signIn(): Promise<string> {
  const { auth } = await connect();
  await auth.authStateReady();
  if (auth.currentUser) return auth.currentUser.uid;
  const { signInAnonymously } = await import('firebase/auth');
  return (await signInAnonymously(auth)).user.uid;
}

/** The name on the player's Google account, or null when they have not signed in with one. */
export async function googleName(): Promise<string | null> {
  const { auth } = await connect();
  await auth.authStateReady();
  const user = auth.currentUser;
  return user && !user.isAnonymous ? user.displayName ?? 'Player' : null;
}

/** Proves to the suggestions sheet who is signed in. Null without a Google login. */
export async function googleToken(): Promise<string | null> {
  const { auth } = await connect();
  await auth.authStateReady();
  const user = auth.currentUser;
  return user && !user.isAnonymous ? user.getIdToken() : null;
}

export async function signInWithGoogle(): Promise<string> {
  const { auth } = await connect();
  const { GoogleAuthProvider, signInWithPopup } = await import('firebase/auth');
  return (await signInWithPopup(auth, new GoogleAuthProvider())).user.displayName ?? 'Player';
}

export async function signOut(): Promise<void> {
  const { auth } = await connect();
  await auth.signOut();
}

async function open(path: string) {
  const { database } = await connect();
  const sdk = await import('firebase/database');
  return { sdk, database, ref: sdk.ref(database, path) };
}

export async function write(path: string, value: unknown): Promise<void> {
  const { sdk, ref } = await open(path);
  await sdk.set(ref, value);
}

export async function erase(path: string): Promise<void> {
  const { sdk, ref } = await open(path);
  await sdk.remove(ref);
}

export async function read(path: string): Promise<unknown> {
  const { sdk, ref } = await open(path);
  return (await sdk.get(ref)).val();
}

/** Erases the path if this player's connection drops. */
export async function eraseOnDisconnect(path: string): Promise<void> {
  const { sdk, ref } = await open(path);
  await sdk.onDisconnect(ref).remove();
}

/** Calls back with the value now and after every change. Returns a function that stops it. */
export function watch(path: string, onValue: (value: unknown) => void, onError: (error: Error) => void = console.error): () => void {
  let stop = () => {};
  let isStopped = false;
  open(path).then(({ sdk, ref }) => {
    if (!isStopped) stop = sdk.onValue(ref, (snapshot) => onValue(snapshot.val()), onError);
  }).catch(onError);
  return () => {
    isStopped = true;
    stop();
  };
}

/** Calls back each time the connection opens, including after a drop. */
export const watchConnected = (onConnect: () => void) =>
  watch('.info/connected', (isConnected) => { if (isConnected) onConnect(); });

let holders = 0;

/*
 * The free plan allows 100 open connections across all games, so one is only kept while something needs it.
 * Each hold needs one release.
 */
export async function holdConnection(): Promise<void> {
  holders++;
  const { sdk, database } = await open('/');
  sdk.goOnline(database);
}

export async function releaseConnection(): Promise<void> {
  holders--;
  const { sdk, database } = await open('/');
  if (holders === 0) sdk.goOffline(database);
}
