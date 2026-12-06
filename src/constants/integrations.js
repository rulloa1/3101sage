// Set this to the Cloudflare Worker URL from worker/README.md once it's
// deployed (e.g. "https://roomsync-whatsapp.your-subdomain.workers.dev").
// The Worker carries both WhatsApp and the live sync between devices.
//
// Left as the placeholder: the Messages view explains what's missing, and
// live sync falls back to the old public ntfy.sh channel so devices keep
// syncing until the Worker is deployed. Once this is set, ntfy.sh is not
// used at all.
// A build can also set it with the VITE_WORKER_URL environment variable.
const FROM_BUILD = (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_WORKER_URL) || '';
export const WHATSAPP_API_BASE = (FROM_BUILD || 'https://roomsync-whatsapp.YOUR-SUBDOMAIN.workers.dev').replace(/\/+$/, '');
// Left as the placeholder, the Messages view explains what's missing instead
// of silently failing every fetch.
export const WHATSAPP_API_BASE = 'https://roomsync-whatsapp.royscompany.workers.dev';

export function isWhatsAppConfigured() {
    return Boolean(WHATSAPP_API_BASE) && !WHATSAPP_API_BASE.includes('YOUR-SUBDOMAIN');
}

// The same Worker, under the name the sync code uses.
export const WORKER_BASE = WHATSAPP_API_BASE;
export const isWorkerConfigured = isWhatsAppConfigured;
// Set this to the Cloudflare Worker URL from voice-worker/README.md once
// it's deployed (e.g. "https://roomsync-voice-agent.your-subdomain.workers.dev").
export const VOICE_API_BASE = 'https://roomsync-voice-agent.royscompany.workers.dev';

export function isVoiceConfigured() {
    return Boolean(VOICE_API_BASE) && !VOICE_API_BASE.includes('YOUR-SUBDOMAIN');
}
