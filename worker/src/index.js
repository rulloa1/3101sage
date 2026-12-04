// ROOMSYNC WHATSAPP BRIDGE
// A Cloudflare Worker so the static RoomSync Pro dashboard (GitHub Pages, no
// server of its own) can hold a real two-way WhatsApp conversation through
// Twilio's WhatsApp API. Twilio can only deliver incoming messages to a
// public webhook, and the Twilio Auth Token must never reach the browser —
// both require something server-side, which is all this Worker is for.
//
// Every message (in or out) is also published to the app's existing ntfy.sh
// sync topic, so it reaches every open dashboard tab the same way a room
// status change or a new reservation already does — no separate realtime
// system to add on the frontend.

// Only the dashboard's own origins get CORS headers. CORS is not the lock —
// the staff key below is — but it stops other websites from scripting the
// API from a staff member's browser.
function allowedOrigins(env) {
    return (env.ALLOWED_ORIGINS || '')
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean);
}

function cors(resp, request, env) {
    const origin = request?.headers.get('Origin');
    if (origin && allowedOrigins(env || {}).includes(origin)) {
        resp.headers.set('Access-Control-Allow-Origin', origin);
        resp.headers.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
        resp.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        resp.headers.set('Access-Control-Max-Age', '86400');
        resp.headers.append('Vary', 'Origin');
    }
    return resp;
}

// Compares two strings without returning early on the first differing
// character, so response timing doesn't leak how much of a guess was right.
export function timingSafeEqual(a, b) {
    const enc = new TextEncoder();
    const x = enc.encode(String(a));
    const y = enc.encode(String(b));
    let diff = x.length ^ y.length;
    const len = Math.max(x.length, y.length);
    for (let i = 0; i < len; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
    return diff === 0;
}

// Every dashboard route (read conversations, send as the hotel, tag) needs
// the staff key. With no STAFF_API_KEY configured the Worker refuses
// everything rather than running open.
function checkStaffAuth(request, env) {
    if (!env.STAFF_API_KEY) return 'not_configured';
    const header = request.headers.get('Authorization') || '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match || !timingSafeEqual(match[1].trim(), env.STAFF_API_KEY)) return 'unauthorized';
    return null;
}

function json(data, status = 200) {
    return new Response(JSON.stringify(data), {
        status,
        headers: { 'Content-Type': 'application/json' }
    });
}

function normalizePhone(twilioAddr) {
    // Twilio addresses look like "whatsapp:+15551234567"
    return (twilioAddr || '').replace(/^whatsapp:/, '');
}

// Twilio signs every webhook request with the Auth Token so a third party
// can't forge an "incoming message" and get it written into a guest's
// conversation history.
async function verifyTwilioSignature(request, authToken, fullUrl) {
    const signature = request.headers.get('X-Twilio-Signature');
    if (!signature || !authToken) return false;

    const formData = await request.clone().formData();
    const params = {};
    for (const [key, value] of formData.entries()) params[key] = value;

    let data = fullUrl;
    Object.keys(params).sort().forEach((key) => { data += key + params[key]; });

    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
        'raw', enc.encode(authToken), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']
    );
    const mac = await crypto.subtle.sign('HMAC', key, enc.encode(data));
    const expected = btoa(String.fromCharCode(...new Uint8Array(mac)));
    return timingSafeEqual(expected, signature);
}

async function getConversation(env, phone) {
    const raw = await env.WHATSAPP_KV.get(`conv:${phone}`);
    return raw ? JSON.parse(raw) : [];
}

async function saveConversation(env, phone, messages) {
    // Keep KV reads/writes cheap — a thread doesn't need unlimited history.
    await env.WHATSAPP_KV.put(`conv:${phone}`, JSON.stringify(messages.slice(-300)));
}

async function touchIndex(env, phone, lastBody, lastAt, direction) {
    const raw = await env.WHATSAPP_KV.get('conv:index');
    const index = raw ? JSON.parse(raw) : [];
    const existing = index.find((c) => c.phone === phone);

    if (existing) {
        existing.lastBody = lastBody;
        existing.lastAt = lastAt;
        existing.lastDirection = direction;
        if (direction === 'in') existing.unread = true;
    } else {
        index.push({
            phone,
            lastBody,
            lastAt,
            lastDirection: direction,
            unread: direction === 'in',
            roomId: null,
            guestName: ''
        });
    }

    index.sort((a, b) => b.lastAt - a.lastAt);
    await env.WHATSAPP_KV.put('conv:index', JSON.stringify(index));
    return index;
}

async function publishToNtfy(env, message) {
    try {
        await fetch(`https://ntfy.sh/${env.NTFY_TOPIC}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(message)
        });
    } catch (e) {
        // A dropped live update still leaves the message in KV — the next
        // /conversations or /messages fetch will show it.
    }
}

export default {
    async fetch(request, env) {
        const response = await route(request, env);
        return cors(response, request, env);
    }
};

async function route(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204 });
    }

    // --- Incoming WhatsApp message (Twilio webhook) ---
    if (url.pathname === '/twilio/webhook' && request.method === 'POST') {
        const valid = await verifyTwilioSignature(request, env.TWILIO_AUTH_TOKEN, request.url);
        if (!valid) return new Response('Invalid signature', { status: 403 });

        const formData = await request.formData();
        const from = normalizePhone(formData.get('From'));
        const body = formData.get('Body') || '';
        const profileName = formData.get('ProfileName') || '';

        if (from) {
            const entry = {
                id: formData.get('MessageSid') || `in_${Date.now()}`,
                direction: 'in',
                body,
                timestamp: Date.now(),
                profileName
            };
            const conv = await getConversation(env, from);
            conv.push(entry);
            await saveConversation(env, from, conv);
            await touchIndex(env, from, body, entry.timestamp, 'in');
            await publishToNtfy(env, { type: 'WHATSAPP_MESSAGE', phone: from, message: entry, profileName });
        }

        // Empty TwiML = accept the message, send no auto-reply.
        return new Response('<Response></Response>', {
            headers: { 'Content-Type': 'text/xml' }
        });
    }

    // Everything below is the dashboard API: staff only.
    const authError = checkStaffAuth(request, env);
    if (authError === 'not_configured') {
        return json({ error: 'STAFF_API_KEY is not set on the Worker — see worker/README.md' }, 503);
    }
    if (authError) return json({ error: 'unauthorized' }, 401);

    // --- Conversation list ---
    if (url.pathname === '/conversations' && request.method === 'GET') {
        const raw = await env.WHATSAPP_KV.get('conv:index');
        return json(raw ? JSON.parse(raw) : []);
    }

    // --- One conversation's history ---
    if (url.pathname === '/messages' && request.method === 'GET') {
        const phone = url.searchParams.get('phone');
        if (!phone) return json({ error: 'phone is required' }, 400);
        return json(await getConversation(env, phone));
    }

    // --- Tag a conversation with a room/guest, or mark it read ---
    if (url.pathname === '/conversations/tag' && request.method === 'POST') {
        const { phone, roomId, guestName, markRead } = await request.json();
        if (!phone) return json({ error: 'phone is required' }, 400);

        const raw = await env.WHATSAPP_KV.get('conv:index');
        const index = raw ? JSON.parse(raw) : [];
        const entry = index.find((c) => c.phone === phone);
        if (entry) {
            if (roomId !== undefined) entry.roomId = roomId;
            if (guestName !== undefined) entry.guestName = guestName;
            if (markRead) entry.unread = false;
            await env.WHATSAPP_KV.put('conv:index', JSON.stringify(index));
        }
        return json({ ok: true });
    }

    // --- Send an outgoing message ---
    if (url.pathname === '/send' && request.method === 'POST') {
        const { phone, body } = await request.json();
        if (!phone || !body) return json({ error: 'phone and body are required' }, 400);

        const auth = btoa(`${env.TWILIO_ACCOUNT_SID}:${env.TWILIO_AUTH_TOKEN}`);
        const form = new URLSearchParams({
            From: `whatsapp:${env.TWILIO_WHATSAPP_FROM}`,
            To: `whatsapp:${phone}`,
            Body: body
        });

        const twilioResp = await fetch(
            `https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_ACCOUNT_SID}/Messages.json`,
            {
                method: 'POST',
                headers: {
                    Authorization: `Basic ${auth}`,
                    'Content-Type': 'application/x-www-form-urlencoded'
                },
                body: form
            }
        );

        if (!twilioResp.ok) {
            const detail = await twilioResp.text();
            return json({ error: 'Twilio send failed', detail }, 502);
        }

        const twilioData = await twilioResp.json();
        const entry = { id: twilioData.sid, direction: 'out', body, timestamp: Date.now() };
        const conv = await getConversation(env, phone);
        conv.push(entry);
        await saveConversation(env, phone, conv);
        await touchIndex(env, phone, body, entry.timestamp, 'out');
        await publishToNtfy(env, { type: 'WHATSAPP_MESSAGE', phone, message: entry });

        return json({ ok: true, message: entry });
    }

    return json({ error: 'Not found' }, 404);
}
