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
function renderRoot() {
  const hash = window.location.hash;
  if (hash.startsWith('#balance=')) return <TenantBalance statement={statementFromHash(hash)} />;
  if (hash.startsWith('#request=')) return <GuestRequestPage roomId={Number(hash.slice('#request='.length))} />;
  return <App />;
}

const root = ReactDOM.createRoot(document.getElementById('root'));
const render = () => root.render(<React.StrictMode>{renderRoot()}</React.StrictMode>);
render();
// Lets a guest page opened in the same window (demo build, embedded previews)
// render without a full reload, and the browser Back button return to the desk.
window.addEventListener('hashchange', render);
