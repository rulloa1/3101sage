// Talks to the roomsync-whatsapp Cloudflare Worker (see worker/README.md).
// The Worker holds the Twilio credentials; this file never sees them.
//
// Every request carries the staff access key. It is NOT in the code or the
// build (the repo and the site are public): each device enters it once in
// the Messages view and it is kept in that browser's localStorage.
import { WHATSAPP_API_BASE, isWhatsAppConfigured } from '../constants/integrations';

const KEY_STORAGE = 'roomsync_whatsapp_staff_key';

export class WhatsAppAuthError extends Error {
    constructor() {
        super('WhatsApp bridge rejected the staff access key');
        this.name = 'WhatsAppAuthError';
    }
}

export function getStaffKey() {
    try {
        return localStorage.getItem(KEY_STORAGE) || '';
    } catch (e) {
        return '';
    }
}

export function setStaffKey(key) {
    try {
        if (key) localStorage.setItem(KEY_STORAGE, key.trim());
        else localStorage.removeItem(KEY_STORAGE);
    } catch (e) {}
}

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
