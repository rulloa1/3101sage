// ROOMSYNC WHATSAPP BRIDGE
// A Cloudflare Worker so the static RoomSync Pro dashboard (GitHub Pages, no
// server of its own) can hold a real two-way WhatsApp conversation through
// Twilio's WhatsApp API. Twilio can only deliver incoming messages to a
// public webhook, and the Twilio Auth Token must never reach the browser —
// both require something server-side, which is all this Worker is for.
//
// It is also the app's live sync relay (see SyncHub below): every dashboard
// holds a WebSocket to it, opened with the staff key, and room, cash and
// checkout changes travel over that socket instead of a public channel.
// WhatsApp messages and guest requests from the QR flyers are pushed onto the
// same socket, so they reach every open dashboard tab at once.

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
    const header = request.headers.get('Authorization') || '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    return checkStaffKey(match ? match[1].trim() : '', env);
}

function checkStaffKey(key, env) {
    if (!env.STAFF_API_KEY) return 'not_configured';
    if (!key || !timingSafeEqual(key, env.STAFF_API_KEY)) return 'unauthorized';
    return null;
}

// Browsers can't put an Authorization header on a WebSocket, so the dashboard
// offers the key as a second subprotocol: ["roomsync", "key.<base64url key>"].
// (Unlike a query string, a subprotocol doesn't end up in URLs or logs.)
const SYNC_PROTOCOL = 'roomsync';

export function keyFromProtocols(header) {
    const offered = (header || '').split(',').map((p) => p.trim());
    if (!offered.includes(SYNC_PROTOCOL)) return null;
    const token = offered.find((p) => p.startsWith('key.'));
    if (!token) return '';
    try {
        const b64 = token.slice(4).replace(/-/g, '+').replace(/_/g, '/');
        const bytes = Uint8Array.from(atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4)), (c) => c.charCodeAt(0));
        return new TextDecoder().decode(bytes);
    } catch (e) {
        return '';
    }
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

function syncHub(env) {
    return env.SYNC_HUB.get(env.SYNC_HUB.idFromName('3101-sage'));
}

async function publishToSync(env, message) {
    try {
        await syncHub(env).fetch('https://sync-hub/broadcast', {
            method: 'POST',
            body: JSON.stringify({ ...message, senderId: 'worker', timestamp: Date.now() })
        });
    } catch (e) {
        // A dropped live update still leaves the message in KV — the next
        // /conversations or /messages fetch will show it.
    }
}

// ---- Guest requests (QR flyers) ---------------------------------------------
// Guests have no key, so this one route is open. It only accepts the fixed
// request types from the flyer page, rebuilds the message itself (nothing the
// caller sends is relayed as-is), and SyncHub limits how often it can be used.
const GUEST_REQUEST_TYPES = ['towels', 'pillows', 'clean_now', 'dnd', 'maintenance', 'other'];

export function buildGuestRequest(input, now = Date.now()) {
    if (!input || typeof input !== 'object') return null;
    const roomId = Number(input.roomId);
    if (!Number.isInteger(roomId) || roomId < 1 || roomId > 9999) return null;
    if (!GUEST_REQUEST_TYPES.includes(input.requestType)) return null;
    const clean = (value, max) => (typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max) : '');
    return {
        type: 'GUEST_REQUEST',
        id: `GR_${now}_${Math.random().toString(36).slice(2, 7)}`,
        roomId,
        requestType: input.requestType,
        label: clean(input.label, 60),
        note: clean(input.note, 500),
        requestTimestamp: now
    };
}

export default {
    async fetch(request, env) {
        const response = await route(request, env);
        // A WebSocket handshake response can't be modified (and CORS doesn't
        // apply to it); everything else gets CORS headers for allowed origins.
        if (response.status === 101) return response;
        return cors(response, request, env);
    }
};

async function route(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204 });
    }

    // --- Live sync socket (staff key in the subprotocol) ---
    if (url.pathname === '/sync/ws') {
        if (request.headers.get('Upgrade') !== 'websocket') return json({ error: 'expected a WebSocket' }, 426);
        const origin = request.headers.get('Origin');
        if (origin && !allowedOrigins(env).includes(origin.replace(/\/+$/, ''))) return json({ error: 'origin not allowed' }, 403);
        const key = keyFromProtocols(request.headers.get('Sec-WebSocket-Protocol'));
        if (key === null) return json({ error: 'missing roomsync subprotocol' }, 400);
        const authError = checkStaffKey(key, env);
        if (authError === 'not_configured') return json({ error: 'STAFF_API_KEY is not set on the Worker' }, 503);
        if (authError) return json({ error: 'unauthorized' }, 401);
        return syncHub(env).fetch('https://sync-hub/connect', request);
    }

    // --- Guest request from a QR flyer (no key; validated and rate limited) ---
    if (url.pathname === '/guest/request' && request.method === 'POST') {
        let input = null;
        try { input = await request.json(); } catch (e) {}
        const message = buildGuestRequest(input);
        if (!message) return json({ error: 'invalid request' }, 400);
        const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
        const res = await syncHub(env).fetch('https://sync-hub/guest', {
            method: 'POST',
            headers: { 'X-Client-IP': ip },
            body: JSON.stringify({ ...message, senderId: 'guest', timestamp: Date.now() })
        });
        if (res.status === 429) return json({ error: 'too many requests' }, 429);
        return json({ ok: true, id: message.id });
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
            await publishToSync(env, { type: 'WHATSAPP_MESSAGE', phone: from, message: entry, profileName });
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

    // --- Lets a dashboard tell "wrong key" apart from "offline" before it
    // opens the sync socket (a failed WebSocket handshake gives no status) ---
    if (url.pathname === '/sync/check' && request.method === 'GET') {
        return json({ ok: true });
    }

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
        await publishToSync(env, { type: 'WHATSAPP_MESSAGE', phone, message: entry });

        return json({ ok: true, message: entry });
    }

    return json({ error: 'Not found' }, 404);
}

// ---- SyncHub -----------------------------------------------------------------
// One Durable Object holds every open dashboard socket and relays each message
// to all the others. It keeps no copy of the data: devices merge what they
// receive (src/services/mergeService.js) and answer SYNC_REQUEST with their
// own state, exactly as they did on the old public channel. Sockets use the
// hibernation API, so an idle hub costs nothing.
const MAX_MESSAGE_BYTES = 900 * 1024;
const GUEST_LIMIT_PER_IP = 8;        // per 10 minutes
const GUEST_LIMIT_TOTAL = 120;       // per 10 minutes, all guests together
const GUEST_WINDOW_MS = 10 * 60 * 1000;

export class SyncHub {
    constructor(ctx, env) {
        this.ctx = ctx;
        this.env = env;
        this.guestHits = [];
        // Keep-alive pings are answered without waking the object.
        if (typeof WebSocketRequestResponsePair !== 'undefined') {
            ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
        }
    }

    async fetch(request) {
        const url = new URL(request.url);

        if (url.pathname === '/connect') {
            const pair = new WebSocketPair();
            const [client, server] = Object.values(pair);
            this.ctx.acceptWebSocket(server);
            return new Response(null, {
                status: 101,
                webSocket: client,
                headers: { 'Sec-WebSocket-Protocol': SYNC_PROTOCOL }
            });
        }

        if (url.pathname === '/broadcast' && request.method === 'POST') {
            this.broadcast(await request.text(), null);
            return new Response('ok');
        }

        if (url.pathname === '/guest' && request.method === 'POST') {
            if (!this.allowGuest(request.headers.get('X-Client-IP') || 'unknown')) {
                return new Response('slow down', { status: 429 });
            }
            this.broadcast(await request.text(), null);
            return new Response('ok');
        }

        return new Response('not found', { status: 404 });
    }

    allowGuest(ip, now = Date.now()) {
        this.guestHits = this.guestHits.filter((hit) => now - hit.at < GUEST_WINDOW_MS);
        if (this.guestHits.length >= GUEST_LIMIT_TOTAL) return false;
        if (this.guestHits.filter((hit) => hit.ip === ip).length >= GUEST_LIMIT_PER_IP) return false;
        this.guestHits.push({ ip, at: now });
        return true;
    }

    webSocketMessage(ws, message) {
        if (typeof message !== 'string') return;
        if (message === 'ping') {
            ws.send('pong');
            return;
        }
        if (message.length > MAX_MESSAGE_BYTES) return;
        try {
            const parsed = JSON.parse(message);
            if (!parsed || typeof parsed.type !== 'string') return;
        } catch (e) {
            return;
        }
        this.broadcast(message, ws);
    }

    webSocketClose(ws, code) {
        try { ws.close(code === 1005 ? 1000 : code, 'closing'); } catch (e) {}
    }

    webSocketError(ws) {
        try { ws.close(1011, 'error'); } catch (e) {}
    }

    broadcast(text, except) {
        for (const ws of this.ctx.getWebSockets()) {
            if (ws === except) continue;
            try { ws.send(text); } catch (e) {}
        }
    }
}
