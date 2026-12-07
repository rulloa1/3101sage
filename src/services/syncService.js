// REAL-TIME CLOUD & MULTI-TAB SYNC SERVICE
//
// Tabs on the same device talk over a BroadcastChannel. Devices talk through
// the RoomSync Cloudflare Worker (worker/src/index.js, SyncHub): a WebSocket
// opened with the staff key, so only staff devices can read or send room,
// cash and checkout changes.
//
// There is no public fallback. The old ntfy.sh topic was readable and
// writable by anyone who knew its name (it was in this public repo), so guest
// names, room status and cash could leak or be forged through it. If the
// Worker is not reachable, this device keeps working on its own copy (and
// other tabs on it still sync over BroadcastChannel); the whole state is sent
// again once the relay is back, and the other devices merge it.
import { WORKER_BASE, isWorkerConfigured } from '../constants/integrations.js';
import { getStaffKey, onStaffKeyChange } from './staffKey.js';

export const myClientId = 'client_' + Math.random().toString(36).substring(2, 9);

const SYNC_PROTOCOL = 'roomsync';
const PING_MS = 25000;

// Local BroadcastChannel for instant multi-tab sync on same machine
export const localBroadcast = (typeof window !== 'undefined' && 'BroadcastChannel' in window)
    ? new BroadcastChannel('roomsync_sage_local_v2')
    : null;

function base64url(text) {
    const bytes = new TextEncoder().encode(text);
    let bin = '';
    bytes.forEach((b) => { bin += String.fromCharCode(b); });
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function workerWsUrl() {
    return WORKER_BASE.replace(/^http/, 'ws') + '/sync/ws';
}

class SyncService {
    constructor() {
        this.ws = null;
        this.isConnected = false;
        this.needsKey = false;
        this.isInitialized = false;
        this.reconnectTimer = null;
        this.pingTimer = null;
        this.retryDelay = 2000;
        this.attempt = 0;
        this.listeners = new Set();
        this.statusListeners = new Set();
        this.label = 'Connecting...';
    }

    // Kept for callers that read it: there is only one cloud channel now.
    get mode() {
        return isWorkerConfigured() ? 'worker' : 'local';
    }

    init() {
        // Guards against duplicate sockets when an effect re-runs (React StrictMode,
        // state changes, hot reload).
        if (this.isInitialized) return;
        this.isInitialized = true;
        this.setupLocalBroadcast();
        // Entering, changing or removing the staff key reconnects straight away.
        onStaffKeyChange(() => {
            if (this.mode === 'worker') this.connectCloud();
        });
        this.connectCloud();
    }

    setupLocalBroadcast() {
        if (localBroadcast) {
            localBroadcast.onmessage = (event) => {
                if (event.data) this.notifyListeners(event.data);
            };
        }
    }

    closeSocket() {
        clearTimeout(this.reconnectTimer);
        clearInterval(this.pingTimer);
        if (this.ws) {
            try {
                this.ws.onclose = null;
                this.ws.onerror = null;
                this.ws.onmessage = null;
                this.ws.close();
            } catch (e) {}
            this.ws = null;
        }
    }

    scheduleReconnect(delay) {
        clearTimeout(this.reconnectTimer);
        this.reconnectTimer = setTimeout(() => this.connectCloud(), delay);
    }

    async connectCloud() {
        this.closeSocket();
        const attempt = ++this.attempt;
        if (!isWorkerConfigured()) {
            this.notifyStatus(false, 'Local Only');
            return;
        }
        this.connectWorker(attempt);
    }

    // ---- Worker relay -------------------------------------------------------
    async connectWorker(attempt) {
        const key = getStaffKey();
        if (!key) {
            this.notifyStatus(false, 'Staff key needed', true);
            return;
        }
        this.notifyStatus(false, 'Connecting...');

        // A refused WebSocket handshake doesn't say why, so ask first: this
        // tells a wrong key apart from being offline.
        let status = 0;
        try {
            const res = await fetch(WORKER_BASE + '/sync/check', { headers: { Authorization: `Bearer ${key}` } });
            status = res.status;
        } catch (e) {
            status = 0;
        }
        if (attempt !== this.attempt) return; // superseded by a newer connect
        if (status === 401) {
            this.notifyStatus(false, 'Staff key rejected', true);
            return;
        }
        if (status !== 200) {
            this.notifyStatus(false, status === 503 ? 'Sync server not set up' : 'Offline / Retry');
            this.scheduleReconnect(this.nextDelay());
            return;
        }

        let ws;
        try {
            ws = new WebSocket(workerWsUrl(), [SYNC_PROTOCOL, 'key.' + base64url(key)]);
        } catch (e) {
            this.notifyStatus(false, 'Local Only');
            return;
        }
        this.ws = ws;

        ws.onopen = () => {
            this.retryDelay = 2000;
            this.notifyStatus(true, 'Cloud Live');
            this.publish({ type: 'SYNC_REQUEST' });
            clearInterval(this.pingTimer);
            this.pingTimer = setInterval(() => {
                try { ws.send('ping'); } catch (e) {}
            }, PING_MS);
        };

        ws.onmessage = (event) => {
            if (typeof event.data !== 'string' || event.data === 'pong') return;
            try {
                this.notifyListeners(JSON.parse(event.data));
            } catch (e) {}
        };

        ws.onclose = () => {
            clearInterval(this.pingTimer);
            if (this.ws !== ws) return;
            this.ws = null;
            this.notifyStatus(false, 'Offline / Retry');
            this.scheduleReconnect(this.nextDelay());
        };

        ws.onerror = () => {
            try { ws.close(); } catch (e) {}
        };
    }

    nextDelay() {
        const delay = this.retryDelay;
        this.retryDelay = Math.min(this.retryDelay * 2, 30000);
        return delay;
    }

    publish(payload) {
        payload.senderId = myClientId;
        payload.timestamp = Date.now();

        // Broadcast to other tabs locally
        if (localBroadcast) {
            try {
                localBroadcast.postMessage(payload);
            } catch (e) {}
        }

        // Resolves true only when the message left this device for the other
        // devices (the relay accepted it), so a caller with something to tell
        // the guest (a sign-in) can word it from what happened rather than a
        // guess. Fire-and-forget callers can keep ignoring the result.
        // Offline changes are not lost: every reconnect sends this device's
        // whole state, and the others merge it.
        if (this.ws && this.ws.readyState === 1) {
            try {
                this.ws.send(JSON.stringify(payload));
                return Promise.resolve(true);
            } catch (e) {}
        }
        return Promise.resolve(false);
    }

    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    subscribeStatus(listener) {
        this.statusListeners.add(listener);
        // Immediately replay the current connection state to new subscribers.
        listener(this.isConnected, this.label, { needsKey: this.needsKey });
        return () => this.statusListeners.delete(listener);
    }

    notifyListeners(data) {
        if (!data || data.senderId === myClientId) return;
        this.listeners.forEach(fn => fn(data));
    }

    notifyStatus(connected, label, needsKey = false) {
        this.isConnected = connected;
        this.label = label;
        this.needsKey = needsKey;
        this.statusListeners.forEach(fn => fn(connected, label, { needsKey }));
    }
}

export const syncService = new SyncService();

// Something a guest's phone sends: a request from a QR flyer, or a room-card
// sign-in. Guests have no staff key, so it goes to the Worker's one open
// route, which checks it, rate-limits it and passes it to the staff
// dashboards. Resolves true only once the Worker has accepted it.
export async function sendGuestEvent(message) {
    if (!isWorkerConfigured()) return false;
    try {
        const res = await fetch(WORKER_BASE + '/guest/request', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(message)
        });
        return res.ok;
    } catch (e) {
        return false;
    }
}

export function sendGuestRequest(request) {
    return sendGuestEvent({ type: 'GUEST_REQUEST', ...request });
}
