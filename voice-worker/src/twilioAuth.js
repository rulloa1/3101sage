// WHO MAY START A CALL ON THIS WORKER
//
// Two public doors, both meant only for Twilio:
//
// 1. POST /voice/answer: Twilio's Voice webhook. Twilio signs it with the
//    account Auth Token (X-Twilio-Signature), so a forged request is refused.
// 2. The Media Stream WebSocket (/twilio?token=...). The answer issues a
//    two-minute signed token in the stream URL, so nobody else can open a
//    stream and run up Workers AI time on this account.
//
// The token is stateless ("<expiresAtMs>.<nonce>.<hex HMAC-SHA256>") because
// Twilio connects within a second of the answer, often to another Cloudflare
// location, where KV may not have caught up yet.
//
// Pure helpers, kept apart from index.ts so tests/voice-auth.test.js can run
// them under Node without the Agents SDK.

const enc = new TextEncoder();

export const CALL_TOKEN_TTL_MS = 2 * 60 * 1000;

export function timingSafeEqual(a, b) {
    const x = enc.encode(String(a));
    const y = enc.encode(String(b));
    let diff = x.length ^ y.length;
    const len = Math.max(x.length, y.length);
    for (let i = 0; i < len; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
    return diff === 0;
}

async function hmac(hash, secret, data) {
    const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash }, false, ['sign']);
    return new Uint8Array(await crypto.subtle.sign('HMAC', key, enc.encode(data)));
}

/**
 * Twilio's webhook signature: base64(HMAC-SHA1(authToken, url + each POST
 * param name+value, sorted by name)). False without a token or signature.
 */
export async function verifyTwilioSignature(request, authToken, fullUrl) {
    const signature = request.headers.get('X-Twilio-Signature');
    if (!signature || !authToken) return false;

    const formData = await request.clone().formData();
    const params = {};
    for (const [key, value] of formData.entries()) {
        params[key] = typeof value === 'string' ? value : value.name;
    }

    let data = fullUrl;
    Object.keys(params).sort().forEach((key) => { data += key + params[key]; });

    const expected = btoa(String.fromCharCode(...(await hmac('SHA-1', authToken, data))));
    return timingSafeEqual(expected, signature);
}

function hex(bytes) {
    return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export async function signCallToken(secret, expMs) {
    const payload = `${expMs}.${crypto.randomUUID()}`;
    return `${payload}.${hex(await hmac('SHA-256', secret, payload))}`;
}

export async function verifyCallToken(token, secret, now = Date.now()) {
    if (!token || !secret) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [expStr, nonce, sigHex] = parts;
    const expMs = Number(expStr);
    // A token can only be minted here, but refuse one whose lifetime is longer
    // than any token this Worker issues.
    if (!Number.isFinite(expMs) || expMs < now || expMs - now > CALL_TOKEN_TTL_MS || !nonce) return false;
    return timingSafeEqual(hex(await hmac('SHA-256', secret, `${expStr}.${nonce}`)), sigHex);
}
