// Set this to the Cloudflare Worker URL from worker/README.md once it's
// deployed (e.g. "https://roomsync-whatsapp.your-subdomain.workers.dev").
// Left as the placeholder, the Messages view explains what's missing instead
// of silently failing every fetch.
export const WHATSAPP_API_BASE = 'https://roomsync-whatsapp.YOUR-SUBDOMAIN.workers.dev';

export function isWhatsAppConfigured() {
    return Boolean(WHATSAPP_API_BASE) && !WHATSAPP_API_BASE.includes('YOUR-SUBDOMAIN');
}
