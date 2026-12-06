// DEVICE SETUP CODES
// A signed-in staff device shows a QR code; a new front desk device scans it
// and is signed in without anyone typing the staff key.
//
// The QR never holds the key. It holds a one-time setup code that:
//   • is 256 random bits, so it cannot be guessed;
//   • is stored only as its SHA-256 hash, so a KV read can't replay it;
//   • expires after SETUP_TTL_SECONDS and is deleted on first use.
// Redeeming a live code returns the staff key to that one device, exactly as
// if someone had typed it in. (KV is eventually consistent, so "first use" is
// best-effort across regions; the short expiry is the hard limit.)

export const SETUP_TTL_SECONDS = 600;
const PREFIX = 'setup:';

function base64url(bytes) {
    let s = '';
    bytes.forEach((b) => { s += String.fromCharCode(b); });
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

async function hashCode(code) {
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(code));
    return base64url(new Uint8Array(digest));
}

// Staff only (the caller has already checked the staff key).
export async function issueSetupCode(env, json, now = Date.now()) {
    const code = base64url(crypto.getRandomValues(new Uint8Array(32)));
    const expiresAt = now + SETUP_TTL_SECONDS * 1000;
    await env.WHATSAPP_KV.put(PREFIX + await hashCode(code), JSON.stringify({ expiresAt }), {
        expirationTtl: SETUP_TTL_SECONDS
    });
    return json({ code, expiresAt });
}

// Public: the code itself is the credential.
export async function redeemSetupCode(request, env, json, now = Date.now()) {
    if (!env.STAFF_API_KEY) return json({ error: 'STAFF_API_KEY is not set on the Worker' }, 503);
    let body = null;
    try { body = await request.json(); } catch (e) { body = null; }
    const code = typeof body?.code === 'string' ? body.code.trim() : '';
    if (!/^[A-Za-z0-9_-]{40,64}$/.test(code)) return json({ error: 'invalid code' }, 400);

    const storageKey = PREFIX + await hashCode(code);
    const raw = await env.WHATSAPP_KV.get(storageKey);
    let record = null;
    try { record = raw ? JSON.parse(raw) : null; } catch (e) { record = null; }
    if (!record || !(Number(record.expiresAt) > now)) {
        if (raw) await env.WHATSAPP_KV.delete(storageKey);
        return json({ error: 'This setup code has expired or was already used. Show a new one.' }, 410);
    }
    await env.WHATSAPP_KV.delete(storageKey);
    return json({ key: env.STAFF_API_KEY });
}
