// Talks to the roomsync-whatsapp Cloudflare Worker (see worker/README.md).
// The Worker holds the Twilio credentials; this file never sees them.
//
// Every request carries the staff access key (see staffKey.js).
import { WHATSAPP_API_BASE, isWhatsAppConfigured } from '../constants/integrations';
import { getStaffKey, setStaffKey } from './staffKey';

export class WhatsAppAuthError extends Error {
    constructor() {
        super('WhatsApp bridge rejected the staff access key');
        this.name = 'WhatsAppAuthError';
    }
}

export { getStaffKey, setStaffKey };

async function request(path, options = {}) {
    if (!isWhatsAppConfigured()) {
        throw new Error('WhatsApp bridge is not configured yet — see worker/README.md');
    }
    const key = getStaffKey();
    if (!key) throw new WhatsAppAuthError();

    const res = await fetch(`${WHATSAPP_API_BASE}${path}`, {
        ...options,
        headers: { ...(options.headers || {}), Authorization: `Bearer ${key}` }
    });
    if (res.status === 401) throw new WhatsAppAuthError();
    if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new Error(`WhatsApp request failed (${res.status}) ${detail}`.trim());
    }
    return res.json();
}

// Device setup QR (see worker/src/deviceSetup.js). Issuing needs the key;
// redeeming uses the one-time code instead and returns the key.
export function issueSetupCode() {
    return request('/setup/issue', { method: 'POST' });
}

export async function redeemSetupCode(code) {
    if (!isWhatsAppConfigured()) throw new Error('Sync is not configured on this build.');
    let res;
    try {
        res = await fetch(`${WHATSAPP_API_BASE}/setup/redeem`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code })
        });
    } catch (e) {
        throw new Error('No connection. Check the Wi-Fi and try again.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok || typeof data.key !== 'string' || !data.key) {
        throw new Error(res.status === 410 || res.status === 400
            ? 'This setup code has expired or was already used. Ask for a new one.'
            : 'Could not sign in. Ask for a new code.');
    }
    return data.key;
}

export function fetchConversations() {
    return request('/conversations');
}

export function fetchMessages(phone) {
    return request(`/messages?phone=${encodeURIComponent(phone)}`);
}

export function sendWhatsAppMessage(phone, body) {
    return request('/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, body })
    });
}

// Reservations the WhatsApp auto-reply booking agent has taken — fetched for
// dashboard backfill the same way conversations are.
export function fetchWhatsAppReservations() {
    return request('/reservations');
}

export function tagConversation(phone, fields) {
    return request('/conversations/tag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, ...fields })
    });
}

export { isWhatsAppConfigured };
