import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import FichaPublica from './pages/FichaPublica.jsx';
import './styles.css';

// /ficha/<código> é a página pública que o cliente abre pelo link do WhatsApp.
// Ela não passa pelo login nem carrega o sistema; todo o resto continua em <App />.
const ficha = window.location.pathname.match(/^\/ficha\/([^/]*)\/?$/);

createRoot(document.getElementById('root')).render(
  <React.StrictMode>{ficha ? <FichaPublica token={ficha[1]} /> : <App />}</React.StrictMode>,
);
