// Talks to the roomsync-voice-agent Cloudflare Worker (see voice-worker/README.md).
// Reuses the same staff access key as the WhatsApp bridge — one key unlocks
// both Workers, so staff only ever enter one secret on a device.
import { VOICE_API_BASE, isVoiceConfigured } from '../constants/integrations';
import { getStaffKey, WhatsAppAuthError } from './whatsappService';

async function request(path, options = {}) {
    if (!isVoiceConfigured()) {
        throw new Error('Voice booking agent is not configured yet — see voice-worker/README.md');
    }
    const key = getStaffKey();
    if (!key) throw new WhatsAppAuthError();

    const res = await fetch(`${VOICE_API_BASE}${path}`, {
        ...options,
        headers: { ...(options.headers || {}), Authorization: `Bearer ${key}` }
    });
    if (res.status === 401) throw new WhatsAppAuthError();
    if (!res.ok) {
        const detail = await res.text().catch(() => '');
        throw new Error(`Voice agent request failed (${res.status}) ${detail}`.trim());
    }
    return res.json();
}

export function fetchVoiceReservations() {
    return request('/voice/reservations');
}

export { isVoiceConfigured };
