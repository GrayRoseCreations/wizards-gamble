import { useEffect, useState } from 'react';
import { googleName, signInWithGoogle } from '../net/store';
import { findSheet, sendSuggestion, TOPICS, type Topic } from '../net/suggestions';
import { Dialog } from './Dialog';

/** Sends a suggestion to the Google Sheet that every game shares. */
export function SuggestionDialog({ onClose }: { onClose: () => void }) {
  const [sheet, setSheet] = useState<string | null>(null);
  const [account, setAccount] = useState<string | null>(null);
  const [topic, setTopic] = useState<Topic>('wizards-gamble');
  const [text, setText] = useState('');
  const [note, setNote] = useState('Connecting');
  const [isSending, setSending] = useState(false);

  useEffect(() => {
    (async () => {
      const found = await findSheet();
      if (!found) return setNote('Suggestions are not connected yet. Please check back soon.');
      const name = await googleName();
      setAccount(name);
      setSheet(found);
      setNote(name ? `Signed in as ${name}.` : 'Sign in to send a suggestion.');
    })().catch((error: unknown) => {
      console.error(error);
      setNote('Could not connect. Close this box and try again.');
    });
  }, []);

  const logIn = () => signInWithGoogle().then((name) => {
    setAccount(name);
    setNote(`Signed in as ${name}.`);
  }, () => setNote('Sign in did not finish.'));

  const send = async () => {
    setSending(true);
    try {
      await sendSuggestion(sheet!, topic, text.trim());
      setText('');
      setNote('Sent. Thank you!');
    } catch (error) {
      setNote(error instanceof TypeError ? 'Could not send. Try again later.' : (error as Error).message);
    }
    setSending(false);
  };

  return (
    <Dialog title="Send a suggestion" onClose={onClose}>
      <label className="stack">
        About
        <select value={topic} onChange={(e) => setTopic(e.target.value as Topic)}>
          {Object.entries(TOPICS).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
      <label className="stack">
        Your suggestion
        <textarea rows={5} maxLength={1980} value={text} onChange={(e) => setText(e.target.value)} />
      </label>
      <p className="muted" role="status">{note}</p>
      {sheet && !account && <button type="button" onClick={logIn}>Sign in with Google</button>}
      <button type="button" className="primary" disabled={!sheet || !account || !text.trim() || isSending} onClick={send}>Send</button>
    </Dialog>
  );
}
