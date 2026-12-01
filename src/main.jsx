import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/index.css';
import App from './App.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { initMonitoring, reportError } from './lib/monitoring.js';

initMonitoring();
window.addEventListener('error', (event) => { if (event.error) reportError(event.error, { source: 'window.error' }); });
window.addEventListener('unhandledrejection', (event) => reportError(event.reason, { source: 'unhandledrejection' }));
// Carregou sem erro de chunk: libera nova tentativa de recarregar no futuro.
window.addEventListener('load', () => { try { sessionStorage.removeItem('nutrix-chunk-reload'); } catch {} });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary area="root">
      <App />
    </ErrorBoundary>
  </StrictMode>
);
