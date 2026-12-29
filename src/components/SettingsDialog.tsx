import { contrast, DEFAULT_SETTINGS, type Settings } from '../settings';
import { setSoundLevel, useSoundLevel, type SoundLevel } from '../sound';
import { AccountSettings } from './AccountSettings';
import { Dialog } from './Dialog';

interface Props {
  settings: Settings;
  /** Changing accounts inside a lobby would lose the player's seat. */
  canSignIn: boolean;
  onChange: (settings: Settings) => void;
  onClose: () => void;
}

export function SettingsDialog({ settings, canSignIn, onChange, onClose }: Props) {
  const sound = useSoundLevel();
  return (
    <Dialog title="Settings" onClose={onClose}>
      <AccountSettings name={settings.name} canSignIn={canSignIn} onNameChange={(name) => onChange({ ...settings, name })} />
      <label className="row">
        Sound
        <select value={sound} onChange={(e) => setSoundLevel(e.target.value as SoundLevel)}>
          <option value="off">Off</option>
          <option value="quiet">Quiet</option>
          <option value="normal">Normal</option>
        </select>
      </label>
      <label className="row">
        Font size
        <select value={settings.fontSize} onChange={(e) => onChange({ ...settings, fontSize: e.target.value as Settings['fontSize'] })}>
          <option value="small">Small</option>
          <option value="normal">Normal</option>
          <option value="large">Large</option>
        </select>
      </label>
      <label className="row">
        Font color
        <input type="color" value={settings.fontColor} onChange={(e) => onChange({ ...settings, fontColor: e.target.value })} />
      </label>
      <label className="row">
        Page background color
        <input type="color" value={settings.pageColor} onChange={(e) => onChange({ ...settings, pageColor: e.target.value })} />
      </label>
      {contrast(settings.fontColor, settings.pageColor) < 4.5 && (
        <p className="warning" role="status">These two colors are hard to read together.</p>
      )}
      <button type="button" onClick={() => onChange({ ...DEFAULT_SETTINGS, name: settings.name })}>Reset colors and size</button>
    </Dialog>
  );
}
