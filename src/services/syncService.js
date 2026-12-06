// REAL-TIME CLOUD & MULTI-TAB SYNC SERVICE
//
// Two ntfy.sh topics over one WebSocket (see syncCrypto.js for why):
//  - the PUBLIC topic: inbound-only doorbell. Guest flyer requests and
//    content-free pings from the WhatsApp worker. Only PUBLIC_INBOUND_TYPES
//    are accepted from it.
//  - the PRIVATE topic: name and AES-GCM key derived from the staff key.
//    Every staff-to-staff message (rooms, ledger, checkout log...) is sealed
//    before it leaves the browser. A device with no staff key keeps
//    same-machine tab sync but sends nothing staff-related to the cloud.
import { getStaffKey } from './whatsappService';
import {
    PUBLIC_TOPIC,
    PUBLIC_OUTBOUND_TYPES,
    deriveSyncChannel,
    sealPayload,
    openPayload,
    readPublicMessage
} from './syncCrypto';

export const myClientId = 'client_' + Math.random().toString(36).substring(2, 9);
export const CLOUD_SYNC_TOPIC = PUBLIC_TOPIC;
const NTFY = 'ntfy.sh';

// Local BroadcastChannel for instant multi-tab sync on same machine
export const localBroadcast = ('BroadcastChannel' in window)
    ? new BroadcastChannel('roomsync_sage_local_v2')
    : null;

class SyncService {
    constructor() {
        this.ws = null;
        this.isConnected = false;
        this.statusLabel = 'Connecting...';
        this.isInitialized = false;
        this.reconnectTimer = null;
        this.listeners = new Set();
        this.statusListeners = new Set();
        this.channel = null;          // { topic, key } once derived
        this.channelFor = null;       // staff key the channel was derived from
        this.connectSeq = 0;
    }

    init() {
        // Guards against duplicate sockets when an effect re-runs (React StrictMode,
        // state changes, hot reload).
        if (this.isInitialized) return;
        this.isInitialized = true;
        this.setupLocalBroadcast();
        this.connectCloud();
    }

    // Call after the staff key is saved or forgotten: re-derives the private
    // channel and reconnects.
    refreshKey() {
        this.channel = null;
        this.channelFor = null;
        if (this.isInitialized) this.connectCloud();
    }

    async getChannel() {
        const key = getStaffKey();
        if (!key) {
            this.channel = null;
            this.channelFor = null;
            return null;
        }
        if (this.channel && this.channelFor === key) return this.channel;
        try {
            const channel = await deriveSyncChannel(key);
            this.channel = channel;
            this.channelFor = key;
            return channel;
        } catch (e) {
            return null;
        }
    }

    setupLocalBroadcast() {
        if (localBroadcast) {
            localBroadcast.onmessage = (event) => {
                if (event.data) this.notifyListeners(event.data);
            };
        }
    }

    async connectCloud() {
        const seq = ++this.connectSeq;
        clearTimeout(this.reconnectTimer);
        if (this.ws) {
            try {
                this.ws.onclose = null;
                this.ws.close();
            } catch (e) {}
            this.ws = null;
        }
        this.notifyStatus(false, 'Connecting...');

        const channel = await this.getChannel();
        if (seq !== this.connectSeq) return; // a newer connect superseded this one

        try {
            const topics = channel ? `${PUBLIC_TOPIC},${channel.topic}` : PUBLIC_TOPIC;
            const ws = new WebSocket(`wss://${NTFY}/${topics}/ws`);
            this.ws = ws;

            ws.onopen = () => {
                if (channel) {
                    this.notifyStatus(true, 'Cloud Live');
                    this.publish({ type: 'SYNC_REQUEST' });
                } else {
                    // Still hears guest requests and WhatsApp pings, but
                    // room/ledger sync needs the staff key.
                    this.notifyStatus(false, 'Staff key needed');
                }
            };

            ws.onmessage = async (event) => {
                let parsed;
                try {
                    parsed = JSON.parse(event.data);
                } catch (e) {
                    return;
                }
                if (parsed.event !== 'message' || !parsed.message) return;
                if (parsed.topic === PUBLIC_TOPIC) {
                    const data = readPublicMessage(parsed.message);
                    if (data) this.notifyListeners(data);
                } else if (channel && parsed.topic === channel.topic) {
                    const data = await openPayload(channel, parsed.message);
                    if (data) this.notifyListeners(data);
                }
            };

            ws.onclose = () => {
                if (this.ws !== ws) return;
                this.notifyStatus(false, 'Offline / Retry');
                clearTimeout(this.reconnectTimer);
                this.reconnectTimer = setTimeout(() => this.connectCloud(), 4000);
            };

            ws.onerror = () => {
                try { ws.close(); } catch (e) {}
            };
        } catch (e) {
            this.notifyStatus(false, 'Local Only');
        }
    }

    publish(payload) {
        payload.senderId = myClientId;
        payload.timestamp = Date.now();

        // Broadcast to other tabs locally (never leaves this machine)
        if (localBroadcast) {
            try {
                localBroadcast.postMessage(payload);
            } catch (e) {}
        }

        this.publishCloud(payload).catch(() => {});
    }

    async publishCloud(payload) {
        let topic;
        let body;
        if (PUBLIC_OUTBOUND_TYPES.has(payload.type)) {
            topic = PUBLIC_TOPIC;
            body = JSON.stringify(payload);
        } else {
            const channel = await this.getChannel();
            if (!channel) return; // no staff key: staff state stays on this device
            topic = channel.topic;
            body = await sealPayload(channel, payload);
        }
        await fetch(`https://${NTFY}/${topic}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body
        });
    }

    subscribe(listener) {
        this.listeners.add(listener);
        return () => this.listeners.delete(listener);
    }

    subscribeStatus(listener) {
        this.statusListeners.add(listener);
        // Immediately replay the current connection state to new subscribers.
        listener(this.isConnected, this.statusLabel);
        return () => this.statusListeners.delete(listener);
    }

    notifyListeners(data) {
        if (!data || data.senderId === myClientId) return;
        this.listeners.forEach(fn => fn(data));
    }

    notifyStatus(connected, label) {
        this.isConnected = connected;
        this.statusLabel = label;
        this.statusListeners.forEach(fn => fn(connected, label));
    }
}

export const syncService = new SyncService();
