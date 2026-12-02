import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import NexoraHome from './pages/NexoraHome';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/layout.css';
import './styles/pages.css';

const container = document.getElementById('root');
if (!container) throw new Error('Elemento #root não encontrado em index.html.');

createRoot(container).render(
  <StrictMode>
    {window.location.pathname.replace(/\/+$/, '') === '/inicio' ? <NexoraHome /> : <App />}
  </StrictMode>,
);
