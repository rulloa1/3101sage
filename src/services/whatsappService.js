// Talks to the roomsync-whatsapp Cloudflare Worker (see worker/README.md).
// The Worker holds the Twilio credentials; this file never sees them.
import { WHATSAPP_API_BASE, isWhatsAppConfigured } from '../constants/integrations';

async function request(path, options) {
    if (!isWhatsAppConfigured()) {
        throw new Error('WhatsApp bridge is not configured yet — see worker/README.md');
    }
    const res = await fetch(`${WHATSAPP_API_BASE}${path}`, options);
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

export function tagConversation(phone, fields) {
    return request('/conversations/tag', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ phone, ...fields })
    });
}

export { isWhatsAppConfigured };
