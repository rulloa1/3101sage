// WHO MAY START A CALL ON THIS WORKER
//
// Two public doors, both meant only for Twilio:
//
// 1. POST /voice/answer: Twilio's Voice webhook. Twilio signs it with the
//    account Auth Token (X-Twilio-Signature), so a forged request is refused.
// 2. The Media Stream WebSocket. Twilio connects to whatever URL the answer
//    returned, so the answer puts a short-lived signed token in that URL's
//    path (/twilio/<token>). Without a valid token nobody can open a stream
//    and run up Workers AI time on this account.
//
// The token is stateless (expiry + HMAC), because KV is eventually consistent
// and Twilio connects within a second of the answer, often from another
// Cloudflare location.

const enc = new TextEncoder();

export const STREAM_TOKEN_TTL_MS = 2 * 60 * 1000;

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

function base64(bytes) {
    return btoa(String.fromCharCode(...bytes));
}

function base64url(bytes) {
    return base64(bytes).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Twilio's webhook signature: base64(HMAC-SHA1(authToken, url + each POST
 * param name+value, sorted by name)). Fails closed without a token.
 */
export async function verifyTwilioSignature(request, authToken, fullUrl) {
    const signature = request.headers.get('X-Twilio-Signature');
    if (!signature || !authToken) return false;
    let data = fullUrl;
    const type = request.headers.get('Content-Type') || '';
    if (type.includes('application/x-www-form-urlencoded') || type.includes('multipart/form-data')) {
        const form = await request.clone().formData();
        const params = {};
        for (const [name, value] of form.entries()) params[name] = String(value);
        Object.keys(params).sort().forEach((name) => { data += name + params[name]; });
    }
    const expected = base64(await hmac('SHA-1', authToken, data));
    return timingSafeEqual(expected, signature);
}

/** A token good for STREAM_TOKEN_TTL_MS: "<expiresAt>.<sig>". */
export async function issueStreamToken(secret, now = Date.now()) {
    const expires = String(now + STREAM_TOKEN_TTL_MS);
    return `${expires}.${base64url(await hmac('SHA-256', secret, `stream:${expires}`))}`;
}

export async function verifyStreamToken(secret, token, now = Date.now()) {
    if (!secret || typeof token !== 'string') return false;
    const match = token.match(/^(\d{10,16})\.([A-Za-z0-9_-]{43})$/);
    if (!match) return false;
    const expires = Number(match[1]);
    if (!(expires > now) || expires - now > STREAM_TOKEN_TTL_MS) return false;
    const expected = base64url(await hmac('SHA-256', secret, `stream:${match[1]}`));
    return timingSafeEqual(expected, match[2]);
}
