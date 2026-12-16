import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './presentation/styles/index.css';
import { App } from './App';
import { registerServiceWorker } from './infrastructure/pwa/register';
import { isEmbedded } from './presentation/embed';

const container = document.getElementById('root');
if (!container) throw new Error('Element #root introuvable');

// Intégré : fond uni (sans la grille), pour se fondre dans l’app hôte.
if (isEmbedded) document.documentElement.dataset.embed = '';

registerServiceWorker();

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
