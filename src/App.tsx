import { useEffect, useState } from 'react';
import { SettingsDialog } from './components/SettingsDialog';
import { cleanKey } from './net/rooms';
import { GuestScreen } from './screens/GuestScreen';
import { LobbyScreen } from './screens/LobbyScreen';
import { MainScreen } from './screens/MainScreen';
import { MatchScreen } from './screens/MatchScreen';
import { applySettings, loadSettings, saveSettings, type Settings } from './settings';

const SCREENS = ['main', 'lobby', 'game'] as const;
/** An invite link ends in "#room-" and the lobby key. */
type Screen = (typeof SCREENS)[number] | `room-${string}`;

// The screen lives in the address, so the phone's Back button works.
function currentScreen(): Screen {
  const name = window.location.hash.slice(1);
  const roomKey = name.startsWith('room-') ? cleanKey(name.slice(5)) : '';
  if (roomKey) return `room-${roomKey}`;
  return SCREENS.find((screen) => screen === name) ?? 'main';
}

export function App() {
  const [screen, setScreen] = useState(currentScreen);
  const [settings, setSettings] = useState(loadSettings);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    const update = () => {
      setScreen(currentScreen());
      setShowSettings(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  const changeSettings = (next: Settings) => {
    setSettings(next);
    applySettings(next);
    saveSettings(next);
  };

  if (screen === 'game') return <MatchScreen />;
  const openSettings = () => setShowSettings(true);
  return (
    <>
      {screen === 'main' ? <MainScreen onOpenSettings={openSettings} />
        : screen === 'lobby' ? <LobbyScreen name={settings.name} onOpenSettings={openSettings} />
          : <GuestScreen key={screen} roomKey={screen.slice(5)} name={settings.name} onOpenSettings={openSettings} />}
      {showSettings && <SettingsDialog canSignIn={screen === 'main'} settings={settings} onChange={changeSettings} onClose={() => setShowSettings(false)} />}
    </>
  );
}
