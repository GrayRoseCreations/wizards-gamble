import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { applySettings, loadSettings } from './settings';
import { loadPictures } from './pictures';
import './styles.css';

applySettings(loadSettings());

loadPictures();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
