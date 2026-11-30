import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import TenantBalance from './components/TenantBalance';
import { statementFromHash } from './services/folioService';
import './index.css';

// A guest link / QR carries the statement in the URL fragment, so it renders a
// read-only page instead of spinning up the operations dashboard and its sync
// socket.
const guestLink = window.location.hash.startsWith('#balance=');
const statement = guestLink ? statementFromHash(window.location.hash) : null;

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {guestLink ? <TenantBalance statement={statement} /> : <App />}
  </React.StrictMode>
);
