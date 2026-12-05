// Set this to the Cloudflare Worker URL from worker/README.md once it's
// deployed (e.g. "https://roomsync-whatsapp.your-subdomain.workers.dev").
// Left as the placeholder, the Messages view explains what's missing instead
// of silently failing every fetch.
export const WHATSAPP_API_BASE = 'https://roomsync-whatsapp.YOUR-SUBDOMAIN.workers.dev';

export function isWhatsAppConfigured() {
    return Boolean(WHATSAPP_API_BASE) && !WHATSAPP_API_BASE.includes('YOUR-SUBDOMAIN');
}

// Set this to the Cloudflare Worker URL from voice-worker/README.md once
// it's deployed (e.g. "https://roomsync-voice-agent.your-subdomain.workers.dev").
export const VOICE_API_BASE = 'https://roomsync-voice-agent.YOUR-SUBDOMAIN.workers.dev';

export function isVoiceConfigured() {
    return Boolean(VOICE_API_BASE) && !VOICE_API_BASE.includes('YOUR-SUBDOMAIN');
}
