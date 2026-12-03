import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import TenantBalance from './components/TenantBalance';
import GuestRequestPage from './components/GuestRequestPage';
import { statementFromHash } from './services/folioService';
import './index.css';

// A guest link / QR carries just enough in the URL fragment to render a
// read-only or write-only page instead of spinning up the operations
// dashboard and its sync socket.
const hash = window.location.hash;
const guestLink = hash.startsWith('#balance=');
const statement = guestLink ? statementFromHash(hash) : null;

const requestLink = hash.startsWith('#request=');
const requestRoomId = requestLink ? Number(hash.slice('#request='.length)) : null;

function renderRoot() {
  if (guestLink) return <TenantBalance statement={statement} />;
  if (requestLink) return <GuestRequestPage roomId={requestRoomId} />;
  return <App />;
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {renderRoot()}
  </React.StrictMode>
);
