import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { play } from './audio/sounds';
import { applySettings, loadSettings } from './settings';
import { loadPictures } from './pictures';
import './styles.css';

applySettings(loadSettings());

loadPictures();

// Menu buttons and links click. Match buttons have their own sounds.
document.addEventListener('click', (event) => {
  if (event.target instanceof Element && event.target.closest('button, a') && !event.target.closest('.game')) play('tap');
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
