import { googleToken } from './store';

/** Killer Escape publishes the address of the Google Sheet that every game shares. */
const SETTINGS_URL = '/killer-escape/connect.json';
const WAIT = 60_000;
let sentAt = -WAIT;

/** Each has its own tab in the sheet. */
export const TOPICS = {
  'killer-escape': 'Killer Escape',
  'summoning-circles': 'Summoning Circles',
  'battle-of-the-bards': 'Battle of the Bards',
  'wizards-gamble': "Wizard's Gamble",
  'zoomies-simulator': 'Zoomies Simulator',
  scorchsworn: 'Scorchsworn',
  'beware-the-pungeon': 'Beware the Pungeon',
  general: 'General suggestion'
} as const;
export type Topic = keyof typeof TOPICS;

/**
 * The sheet's script only knows the games it was made for. Newer ones go to General with their name in front,
 * and a formula in the sheet copies them to the game's own tab.
 */
const NEW_GAMES: readonly Topic[] = ['scorchsworn'];

/** The sheet's address, or null while it is not connected. */
export async function findSheet(): Promise<string | null> {
  const response = await fetch(SETTINGS_URL, { cache: 'no-cache' });
  const { reports } = (response.ok ? await response.json() : {}) as { reports?: unknown };
  return typeof reports === 'string' && reports.startsWith('https://') ? reports : null;
}

/** Sends a suggestion. Throws a message for the player when it can't. */
export async function sendSuggestion(sheet: string, game: Topic, text: string, now = Date.now()): Promise<void> {
  if (now - sentAt < WAIT) throw new Error('Please wait a minute between suggestions.');
  const idToken = await googleToken();
  if (!idToken) throw new Error('Sign in with Google first.');
  const isNew = NEW_GAMES.includes(game);
  // The sheet's reply can't be read from another site, so this only shows that it was sent.
  await fetch(sheet, {
    method: 'POST',
    mode: 'no-cors',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ type: 'SUGGESTION', game: isNew ? 'general' : game, idToken, text: isNew ? `[${TOPICS[game]}] ${text}` : text, appVersion: 'wizards-gamble' })
  });
  sentAt = now;
}
