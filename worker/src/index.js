import { guestPortal } from './guestPortal.js';
import { issueSetupCode, redeemSetupCode } from './deviceSetup.js';
import { handleCopilot } from './copilot.js';
import { handleTranscribe } from './transcribe.js';

// ROOMSYNC WHATSAPP BRIDGE
// A Cloudflare Worker so the static RoomSync Pro dashboard (GitHub Pages, no
// server of its own) can hold a real two-way WhatsApp conversation through
// Meta's WhatsApp Cloud API (when META_* secrets are set) or Twilio's
// WhatsApp API otherwise. Either provider can only deliver incoming messages
// to a public webhook, and their tokens must never reach the browser — both
// require something server-side, which is all this Worker is for.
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
        // Conversations and guest data must never be served from a cache.
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
    });
}

async function readJson(request) {
    try {
        return await request.json();
    } catch {
        return null;
    }
}

export function isValidIsoDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function validateBookingArgs(args) {
    if (!args || typeof args !== 'object') return 'Invalid booking arguments.';
    if (!String(args.guestName || '').trim()) return 'Guest full name is required.';
    if (!String(args.phone || '').trim()) return 'Callback phone number is required.';
    if (!isValidIsoDate(args.checkIn) || !isValidIsoDate(args.checkOut)) {
        return 'Dates must be valid YYYY-MM-DD calendar dates.';
    }
    if (args.checkOut <= args.checkIn) {
        return 'checkOut date must be after checkIn date.';
    }
    const partySize = Number(args.partySize);
    if (!Number.isFinite(partySize) || partySize < 1) {
        return 'partySize must be at least 1.';
    }
    return null;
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

// Meta signs every Cloud API webhook POST with the app secret
// (X-Hub-Signature-256: sha256=<hex HMAC of the raw body>).
async function verifyMetaSignature(rawBody, header, appSecret) {
    if (!header || !appSecret) return false;
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
        'raw', enc.encode(appSecret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const mac = await crypto.subtle.sign('HMAC', key, enc.encode(rawBody));
    const hex = [...new Uint8Array(mac)].map((b) => b.toString(16).padStart(2, '0')).join('');
    return timingSafeEqual(`sha256=${hex}`, header.trim());
}

// Meta sends numbers as bare digits ("15551234567"); store them the same
// "+15551234567" way Twilio's do so threads stay keyed consistently.
function normalizeMetaPhone(waId) {
    const digits = String(waId || '').replace(/\D/g, '');
    return digits ? `+${digits}` : '';
}

function useMeta(env) {
    return Boolean(env.META_ACCESS_TOKEN && env.META_PHONE_NUMBER_ID);
}

// Shared by both providers' webhooks: store, index, broadcast, let the bot answer.
// Returns false (and does nothing) for a message already stored: Meta and
// Twilio both retry a webhook that didn't get a fast 200, and without this a
// retry is stored twice and the bot answers the guest twice.
async function recordIncoming(env, ctx, { from, body, id, profileName }) {
    const conv = await getConversation(env, from);
    if (id && conv.some((m) => m.id === id)) return false;

    const entry = { id: id || `in_${Date.now()}`, direction: 'in', body, timestamp: Date.now(), profileName };
    conv.push(entry);
    await saveConversation(env, from, conv);
    await touchIndex(env, from, body, entry.timestamp, 'in');
    await publishToSync(env, { type: 'WHATSAPP_MESSAGE', phone: from, message: entry, profileName });
    const botWork = handleIncomingForBot(env, from).catch((e) =>
        console.error(JSON.stringify({ event: 'whatsapp_bot_error', error: String(e?.message || e) }))
    );
    if (ctx?.waitUntil) ctx.waitUntil(botWork);
    else await botWork;
    return true;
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
            guestName: '',
            botActive: true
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

// ---- Guest requests (QR flyers) and room-card sign-ins ----------------------
// Guests have no key, so this one route is open. It only accepts the fixed
// request types from the flyer page and a room-card sign-in, rebuilds the message itself (nothing the
// caller sends is relayed as-is), and SyncHub limits how often it can be used.
const GUEST_REQUEST_TYPES = ['towels', 'pillows', 'clean_now', 'dnd', 'maintenance', 'other'];

export function buildGuestRequest(input, now = Date.now()) {
    if (!input || typeof input !== 'object') return null;
    const roomId = Number(input.roomId);
    if (!Number.isInteger(roomId) || roomId < 1 || roomId > 9999) return null;
    // A room-card sign-in (src/arrival/signin.js): just the suite and when.
    // A time more than 10 minutes off is replaced with the Worker's own clock.
    if (input.type === 'ARRIVAL_SIGNIN') {
        const at = Number(input.signedInAt);
        return {
            type: 'ARRIVAL_SIGNIN',
            roomId,
            signedInAt: Number.isFinite(at) && Math.abs(at - now) <= 10 * 60 * 1000 ? at : now
        };
    }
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

// --- AI auto-reply booking agent ------------------------------------------
// Runs on the same Workers AI binding as everything else here — no second
// vendor. Active per-conversation until staff sends a message into that
// thread themselves (handBackToStaff), so the bot and a human never talk
// over each other; staff can hand it back with /conversations/tag.

const BOOKING_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

export const FALLBACK_REPLY = 'Thanks for messaging 3101 Sage. The front desk has your message and will reply shortly.';

const BOOKING_TOOLS = [{
    name: 'bookReservation',
    description: 'Create the confirmed room reservation. Call this only after the guest has clearly confirmed the booking details are correct.',
    parameters: {
        type: 'object',
        properties: {
            guestName: { type: 'string', description: 'Full name of the guest' },
            phone: { type: 'string', description: 'Callback phone number' },
            checkIn: { type: 'string', description: 'Check-in date, as YYYY-MM-DD' },
            checkOut: { type: 'string', description: 'Check-out date, as YYYY-MM-DD' },
            partySize: { type: 'number', description: 'Number of guests staying' },
            roomNote: { type: 'string', description: 'Any room type preference or special request mentioned' }
        },
        required: ['guestName', 'phone', 'checkIn', 'checkOut', 'partySize']
    }
}];

function bookingSystemPrompt(phone) {
    const today = new Date().toISOString().slice(0, 10);
    return `You are the WhatsApp booking assistant for 3101 Sage Rd, a hotel.
Today's date is ${today} (UTC). Use this date when converting relative dates
such as "tonight", "tomorrow", or "this Friday" into YYYY-MM-DD.
Keep replies short and friendly, like a text message — a sentence or two,
never a wall of text.

The guest is messaging from ${phone}. Treat that as their callback number
unless they give you a different one — don't ask for it if they haven't
mentioned wanting a different one.

Collect naturally over a few messages (don't demand everything at once):
- the guest's full name
- check-in date and check-out date (check-out must be after check-in)
- how many guests are staying
A room-type preference is optional — ask once, move on either way.

Once you have all required details, summarize them in one message and ask
the guest to confirm. Only call bookReservation after a clear yes. After it
succeeds, tell them it's booked and the front desk will have everything
ready.

If asked something you can't help with (rates, specific room availability),
say the front desk can help with that by phone or at arrival.`;
}

async function createAgentReservation(env, args, channel) {
    const reservation = {
        id: `R_${channel}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        roomId: null,
        guestName: String(args.guestName || '').slice(0, 80),
        phone: String(args.phone || '').slice(0, 32),
        checkIn: String(args.checkIn || '').slice(0, 10),
        checkOut: String(args.checkOut || '').slice(0, 10),
        rate: 0,
        source: 'direct',
        channel,
        status: 'upcoming',
        notes: args.roomNote
            ? `Booked by WhatsApp — ${args.roomNote} (party of ${args.partySize})`
            : `Booked by WhatsApp (party of ${args.partySize})`,
        createdAt: Date.now(),
        waitingForKeyAt: null,
        keyEtaMinutes: null,
        checkedInAt: null,
        checkedOutAt: null
    };

    const raw = await env.WHATSAPP_KV.get('reservations:list');
    const list = raw ? JSON.parse(raw) : [];
    list.push(reservation);
    await env.WHATSAPP_KV.put('reservations:list', JSON.stringify(list.slice(-500)));

    await publishToSync(env, { type: 'AGENT_RESERVATION_CREATED', reservation });

    return reservation;
}

// One function-calling turn, plus the follow-up turn if a tool was called —
// mirrors Workers AI's documented traditional function-calling flow.
async function runBookingAgent(env, phone, conversation) {
    const messages = [
        { role: 'system', content: bookingSystemPrompt(phone) },
        ...conversation.slice(-20).map((m) => ({
            role: m.direction === 'in' ? 'user' : 'assistant',
            content: m.body
        }))
    ];

    const first = await env.AI.run(BOOKING_MODEL, { messages, tools: BOOKING_TOOLS, max_tokens: 400 });

    if (Array.isArray(first.tool_calls) && first.tool_calls.length > 0) {
        const call = first.tool_calls[0];
        let toolResult;
        if (call.name === 'bookReservation') {
            const args = { ...(call.arguments || {}), phone: call.arguments?.phone || phone };
            const validationError = validateBookingArgs(args);
            if (validationError) {
                toolResult = { error: validationError };
            } else {
                const reservation = await createAgentReservation(env, args, 'whatsapp');
                toolResult = { confirmationId: reservation.id, status: 'booked' };
            }
        } else {
            toolResult = { error: 'unknown tool' };
        }

        const followUp = await env.AI.run(BOOKING_MODEL, {
            messages: [
                ...messages,
                { role: 'assistant', content: JSON.stringify(call) },
                { role: 'tool', content: JSON.stringify(toolResult) }
            ],
            tools: BOOKING_TOOLS,
            max_tokens: 300
        });
        return followUp.response || "You're booked — the front desk will have everything ready.";
    }

    return first.response || "Sorry, could you say that again?";
}

async function sendWhatsAppText(env, phone, body) {
    if (useMeta(env)) {
        const version = env.META_GRAPH_VERSION || 'v21.0';
        const metaResp = await fetch(
            `https://graph.facebook.com/${version}/${env.META_PHONE_NUMBER_ID}/messages`,
            {
                method: 'POST',
                headers: { Authorization: `Bearer ${env.META_ACCESS_TOKEN}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messaging_product: 'whatsapp',
                    to: String(phone).replace(/\D/g, ''),
                    type: 'text',
                    text: { body }
                })
            }
        );
        if (!metaResp.ok) {
            throw new Error(`WhatsApp Cloud API send failed (${metaResp.status}): ${await metaResp.text()}`);
        }
        const metaData = await metaResp.json();
        return { id: metaData.messages?.[0]?.id || `out_${Date.now()}`, direction: 'out', body, timestamp: Date.now(), by: 'bot' };
    }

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
            headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' },
            body: form
        }
    );

    if (!twilioResp.ok) {
        throw new Error(`Twilio send failed (${twilioResp.status}): ${await twilioResp.text()}`);
    }
    const twilioData = await twilioResp.json();
    return { id: twilioData.sid, direction: 'out', body, timestamp: Date.now(), by: 'bot' };
}

async function isBotActive(env, phone) {
    const raw = await env.WHATSAPP_KV.get('conv:index');
    const index = raw ? JSON.parse(raw) : [];
    const entry = index.find((c) => c.phone === phone);
    return !entry || entry.botActive !== false;
}

async function handleIncomingForBot(env, phone) {
    if (!(await isBotActive(env, phone))) return;

    const conv = await getConversation(env, phone);
    // A Workers AI outage, quota limit or missing binding must not leave the
    // guest unanswered: fall back to a plain acknowledgement instead.
    let reply;
    try {
        if (!env.AI) throw new Error('Workers AI binding (AI) is not configured');
        reply = await runBookingAgent(env, phone, conv);
    } catch (error) {
        console.error('[bot] booking agent failed, sending fallback reply:', error);
        reply = FALLBACK_REPLY;
    }

    const entry = await sendWhatsAppText(env, phone, reply);
    const updated = [...conv, entry];
    await saveConversation(env, phone, updated);
    await touchIndex(env, phone, reply, entry.timestamp, 'out');
    await publishToSync(env, { type: 'WHATSAPP_MESSAGE', phone, message: entry });
}

export default {
    async fetch(request, env, ctx) {
        try {
            const response = await route(request, env, ctx);
            // A WebSocket handshake response can't be modified (and CORS doesn't
            // apply to it); everything else gets CORS headers for allowed origins.
            if (response.status === 101) return response;
            return cors(response, request, env);
        } catch (error) {
            console.error(JSON.stringify({
                event: 'whatsapp_worker_error',
                path: new URL(request.url).pathname,
                error: error instanceof Error ? error.message : String(error)
            }));
            return cors(json({ error: 'Internal server error' }, 500), request, env);
        }
    }
};

async function route(request, env, ctx) {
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
        return json({ ok: true, id: message.id || null });
    }

    // --- Meta WhatsApp Cloud API: one-time webhook verification handshake ---
    if (url.pathname === '/meta/webhook' && request.method === 'GET') {
        const mode = url.searchParams.get('hub.mode');
        const token = url.searchParams.get('hub.verify_token') || '';
        const challenge = url.searchParams.get('hub.challenge') || '';
        if (mode === 'subscribe' && env.META_VERIFY_TOKEN && timingSafeEqual(token, env.META_VERIFY_TOKEN)) {
            return new Response(challenge, { status: 200, headers: { 'Content-Type': 'text/plain' } });
        }
        return new Response('Forbidden', { status: 403 });
    }

    // --- Incoming WhatsApp message (Meta Cloud API webhook) ---
    if (url.pathname === '/meta/webhook' && request.method === 'POST') {
        const rawBody = await request.text();
        const valid = await verifyMetaSignature(rawBody, request.headers.get('X-Hub-Signature-256'), env.META_APP_SECRET);
        if (!valid) return new Response('Invalid signature', { status: 403 });

        let payload;
        try { payload = JSON.parse(rawBody); } catch { return new Response('Bad JSON', { status: 400 }); }

        const incoming = [];
        for (const e of payload.entry || []) {
            for (const change of e.changes || []) {
                const value = change.value || {};
                const names = {};
                for (const c of value.contacts || []) names[c.wa_id] = c.profile?.name || '';
                // Delivery/read receipts arrive as value.statuses; only messages are stored.
                for (const m of value.messages || []) {
                    const from = normalizeMetaPhone(m.from);
                    if (!from) continue;
                    const body = m.type === 'text'
                        ? (m.text?.body || '')
                        : m.type === 'button' ? (m.button?.text || '')
                        : m.type === 'interactive' ? (m.interactive?.button_reply?.title || m.interactive?.list_reply?.title || '')
                        : `[${m.type} message]`;
                    incoming.push({ from, body, id: m.id, profileName: names[m.from] || '' });
                }
            }
        }
        const metaWork = (async () => {
            // Already running under waitUntil: no ctx, so each bot reply is
            // awaited here instead of being scheduled as a second, untracked job.
            for (const evt of incoming) {
                await recordIncoming(env, null, evt);
            }
        })();
        if (ctx?.waitUntil) ctx.waitUntil(metaWork);
        else await metaWork;
        // Meta retries anything that isn't a fast 200.
        return new Response('OK', { status: 200 });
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
            // The bot's reply goes out over the send API (waitUntil), not this response.
            await recordIncoming(env, ctx, { from, body, id: formData.get('MessageSid'), profileName });
        }

        // Empty TwiML = accept the message, send no auto-reply.
        return new Response('<Response></Response>', {
            headers: { 'Content-Type': 'text/xml' }
        });
    }

    // --- Device setup QR: a one-time code stands in for the staff key ---
    if (url.pathname === '/setup/redeem' && request.method === 'POST') {
        return redeemSetupCode(request, env, json);
    }

    // Guest dashboard: authorised by the guest's own expiring link token.
    const guestRoute = url.pathname.match(/^\/guest-portal\/(\d+)$/);
    if (guestRoute) return guestPortal(request, env, guestRoute[1], false, json);

    // Everything below is the dashboard API: staff only.
    const authError = checkStaffAuth(request, env);
    if (authError === 'not_configured') {
        return json({ error: 'STAFF_API_KEY is not set on the Worker — see worker/README.md' }, 503);
    }
    if (authError) return json({ error: 'unauthorized' }, 401);

    const staffPortalRoute = url.pathname.match(/^\/staff\/guest-portal\/(\d+)$/);
    if (staffPortalRoute) return guestPortal(request, env, staffPortalRoute[1], true, json);
    // --- Lets a dashboard tell "wrong key" apart from "offline" before it
    // opens the sync socket (a failed WebSocket handshake gives no status) ---
    if (url.pathname === '/sync/check' && request.method === 'GET') {
        return json({ ok: true });
    }

    // --- Device setup QR: issue a one-time code (staff only) ---
    if (url.pathname === '/setup/issue' && request.method === 'POST') {
        return issueSetupCode(env, json);
    }

    // --- Desk Copilot: staff questions answered by Workers AI ---
    if (url.pathname === '/copilot' && request.method === 'POST') {
        return handleCopilot(request, env, json);
    }

    // --- Desk Assistant: speech to text for browsers that can't listen ---
    if (url.pathname === '/assistant/transcribe' && request.method === 'POST') {
        return handleTranscribe(request, env, json);
    }

    // --- Relay from sibling Workers (e.g. voice-worker) onto SyncHub ---
    if (url.pathname === '/sync/broadcast' && request.method === 'POST') {
        const event = await readJson(request);
        if (!event || typeof event.type !== 'string') return json({ error: 'Valid event payload required' }, 400);
        await publishToSync(env, event);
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

    // --- Tag a conversation with a room/guest, mark it read, or hand the
    //     bot back control (botActive: true) / off it (botActive: false) ---
    if (url.pathname === '/conversations/tag' && request.method === 'POST') {
        const payload = await readJson(request);
        if (!payload) return json({ error: 'Invalid JSON body' }, 400);
        const { phone, roomId, guestName, markRead, botActive } = payload;
        if (!phone) return json({ error: 'phone is required' }, 400);

        const raw = await env.WHATSAPP_KV.get('conv:index');
        const index = raw ? JSON.parse(raw) : [];
        const entry = index.find((c) => c.phone === phone);
        if (entry) {
            if (roomId !== undefined) entry.roomId = roomId;
            if (guestName !== undefined) entry.guestName = guestName;
            if (markRead) entry.unread = false;
            if (typeof botActive === 'boolean') entry.botActive = botActive;
            await env.WHATSAPP_KV.put('conv:index', JSON.stringify(index));
        }
        return json({ ok: true });
    }

    // --- Send an outgoing message as staff — also hands the bot off for
    //     this thread, so it doesn't reply over a human who just stepped in ---
    if (url.pathname === '/send' && request.method === 'POST') {
        const payload = await readJson(request);
        if (!payload) return json({ error: 'Invalid JSON body' }, 400);
        const { phone, body } = payload;
        if (!phone || !body) return json({ error: 'phone and body are required' }, 400);

        let entry;
        try {
            entry = { ...(await sendWhatsAppText(env, phone, body)), by: 'staff' };
        } catch (e) {
            return json({ error: 'WhatsApp send failed', detail: String(e.message || e) }, 502);
        }

        const conv = await getConversation(env, phone);
        conv.push(entry);
        await saveConversation(env, phone, conv);
        await touchIndex(env, phone, body, entry.timestamp, 'out');

        const raw = await env.WHATSAPP_KV.get('conv:index');
        const index = raw ? JSON.parse(raw) : [];
        const convEntry = index.find((c) => c.phone === phone);
        if (convEntry) {
            convEntry.botActive = false;
            await env.WHATSAPP_KV.put('conv:index', JSON.stringify(index));
        }

        await publishToSync(env, { type: 'WHATSAPP_MESSAGE', phone, message: entry });

        return json({ ok: true, message: entry });
    }

    // --- Reservations the bot has booked over WhatsApp (dashboard backfill) ---
    if (url.pathname === '/reservations' && request.method === 'GET') {
        const raw = await env.WHATSAPP_KV.get('reservations:list');
        return json(raw ? JSON.parse(raw) : []);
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
