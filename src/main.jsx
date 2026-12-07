import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import OperationsPrototype from './components/OperationsPrototype';
import PortfolioPage from './components/PortfolioPage';
import { GuestPortal, GuestSignIn } from './components/GuestPortal';
import TenantBalance from './components/TenantBalance';
import DeviceSetupPage from './components/DeviceSetupPage';
import GuestRequestPage from './components/GuestRequestPage';
import { statementFromHash } from './services/folioService';
import './index.css';
import { IS_OYO } from './constants/brand';

// Brand accent: OYO red by default, the independent palette after the switch.
if (!IS_OYO) document.documentElement.classList.add('brand-independent');

// A guest link / QR carries just enough in the URL fragment to render a
// read-only or write-only page instead of spinning up the operations
// dashboard and its sync socket.
const STAFF_TITLE = 'RoomSync Pro | 3101 Sage Operations';

// A scanned QR opens in a guest's browser, so the tab (and anything that reads
// the title) must name the OYO guest page, not the staff dashboard.
function setRouteTitle(title) {
  if (document.title !== title) document.title = title;
}

function renderRoot() {
  const hash = window.location.hash;
  setRouteTitle(STAFF_TITLE);
  // A staff device-setup QR: sign in before the dashboard (and sync) start.
  if (/^#device-setup=[A-Za-z0-9_-]{40,64}$/.test(hash)) return <DeviceSetupPage code={hash.slice('#device-setup='.length)} />;
  if (hash === '#prototype') return <OperationsPrototype />;
  if (hash === '#portfolio') return <PortfolioPage />;
  if (hash === '#guest-room' || /^#guest-room=\d{1,5}$/.test(hash)) {
    setRouteTitle('Guest dashboard | OYO Hotel & Apartments Houston Galleria');
    return <GuestSignIn key={hash} initialRoom={hash.split('=')[1]} />;
  }
  if (hash.startsWith('#guest=')) {
    setRouteTitle('Guest dashboard | OYO Hotel & Apartments Houston Galleria');
    const [room, token] = hash.slice('#guest='.length).split('.');
    if (!/^\d{1,5}$/.test(room) || !/^[a-f0-9-]{36}$/.test(token || '')) return <TenantBalance />;
    return <GuestPortal key={hash} room={room} token={token} />;
  }
  if (hash.startsWith('#balance=')) {
    setRouteTitle('Your balance | OYO Hotel & Apartments Houston Galleria');
    return <TenantBalance statement={statementFromHash(hash)} />;
  }
  if (hash.startsWith('#request=')) {
    setRouteTitle('Housekeeping requests | OYO Hotel & Apartments Houston Galleria');
    return <GuestRequestPage roomId={Number(hash.slice('#request='.length))} />;
  }
  return <App />;
}

const root = ReactDOM.createRoot(document.getElementById('root'));
const render = () => root.render(<React.StrictMode>{renderRoot()}</React.StrictMode>);
render();
// Lets a guest page opened in the same window (demo build, embedded previews)
// render without a full reload, and the browser Back button return to the desk.
window.addEventListener('hashchange', render);


