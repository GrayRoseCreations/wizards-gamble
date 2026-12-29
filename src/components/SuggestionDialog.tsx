import { Dialog } from './Dialog';

/** Sending is connected later, after player login. */
export function SuggestionDialog({ onClose }: { onClose: () => void }) {
  return (
    <Dialog title="Send a suggestion" onClose={onClose}>
      <label className="stack">
        About
        <select defaultValue="wizards-gamble">
          <option value="wizards-gamble">Wizard's Gamble</option>
          <option value="battle-of-the-bards">Battle of the Bards</option>
          <option value="summoning-circles">Summoning Circles</option>
          <option value="killer-escape">Killer Escape</option>
          <option value="general">General suggestion</option>
        </select>
      </label>
      <label className="stack">
        Your suggestion
        <textarea rows={5} maxLength={2000} />
      </label>
      <p className="muted">Sending is not available yet.</p>
      <button type="button" className="primary" disabled>Send</button>
    </Dialog>
  );
}
