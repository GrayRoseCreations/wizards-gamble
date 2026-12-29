import { setLevels, useLevels, type Level } from './levels';

/** Separate choices for sound effects and music, for the Settings menu. */
export function AudioSettings() {
  const { isMuted, ...levels } = useLevels();
  return (
    <>
      {(['sound', 'music'] as const).map((kind) => (
        <label key={kind} className="row">
          {kind === 'sound' ? 'Sound effects' : 'Music'}
          <select value={isMuted ? 'off' : levels[kind]} onChange={(e) => setLevels({ ...(isMuted && { sound: 'off', music: 'off' }), [kind]: e.target.value as Level, isMuted: false })}>
            <option value="off">Off</option>
            <option value="quiet">Quiet</option>
            <option value="normal">Normal</option>
          </select>
        </label>
      ))}
    </>
  );
}

/** Turns everything off and back on during a match. */
export function MuteButton({ className = 'quiet' }: { className?: string }) {
  const { isMuted } = useLevels();
  return (
    <button type="button" className={className} aria-pressed={!isMuted} onClick={() => setLevels({ isMuted: !isMuted })}>
      {isMuted ? 'Sound off' : 'Sound on'}
    </button>
  );
}
