import { guestPortal } from './guestPortal.js';

// ROOMSYNC WHATSAPP BRIDGE
// A Cloudflare Worker so the static RoomSync Pro dashboard (GitHub Pages, no
// server of its own) can hold a real two-way WhatsApp conversation through
// Meta's WhatsApp Cloud API (when META_* secrets are set) or Twilio's
// WhatsApp API otherwise. Either provider can only deliver incoming messages
// to a public webhook, and their tokens must never reach the browser — both
// require something server-side, which is all this Worker is for.
//
// Every change (a message in or out, a booking) also rings the app's public
// ntfy.sh topic with a content-free ping — just { type } — so open dashboards
// refetch over the staff-key-protected API (/conversations, /messages,
// /reservations). ntfy topics are readable by anyone who knows the name, and
// this one's name is public, so a ping must never carry a phone number, a
// name or message text (tests/ntfy-privacy.test.js checks this).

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
        // Conversations and guest data must never be served from a cache.
        headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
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
    await publishToNtfy(env, 'WHATSAPP_UPDATED');
    const botRun = handleIncomingForBot(env, from).catch((e) => console.error('[bot]', e));
    if (ctx?.waitUntil) ctx.waitUntil(botRun);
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

// The only things a ping may say. Adding a field here puts it on a public channel.
export const NTFY_PING_TYPES = new Set(['WHATSAPP_UPDATED', 'RESERVATIONS_UPDATED']);

async function publishToNtfy(env, type) {
    if (!NTFY_PING_TYPES.has(type)) throw new Error(`unknown ntfy ping type: ${type}`);
    try {
        await fetch(`https://ntfy.sh/${env.NTFY_TOPIC}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
            body: JSON.stringify({ type })
        });
    } catch (e) {
        // A dropped live update still leaves the message in KV — the next
        // /conversations or /messages fetch will show it.
    }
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
    return `You are the WhatsApp booking assistant for 3101 Sage Rd, a hotel.
Keep replies short and friendly, like a text message — a sentence or two,
never a wall of text.

The guest is messaging from ${phone}. Treat that as their callback number
unless they give you a different one — don't ask for it if they haven't
mentioned wanting a different one.

Collect naturally over a few messages (don't demand everything at once):
- the guest's full name
- check-in date and check-out date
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

    await publishToNtfy(env, 'RESERVATIONS_UPDATED');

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
            const reservation = await createAgentReservation(env, call.arguments || {}, 'whatsapp');
            toolResult = { confirmationId: reservation.id, status: 'booked' };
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
    await publishToNtfy(env, 'WHATSAPP_UPDATED');
}

export default {
    async fetch(request, env, ctx) {
        const response = await route(request, env, ctx);
        return cors(response, request, env);
    }
};

async function route(request, env, ctx) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204 });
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
                    await recordIncoming(env, ctx, { from, body, id: m.id, profileName: names[m.from] || '' });
                }
            }
        }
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
        const { phone, roomId, guestName, markRead, botActive } = await request.json();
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
        const { phone, body } = await request.json();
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

        await publishToNtfy(env, 'WHATSAPP_UPDATED');

        return json({ ok: true, message: entry });
    }

    // --- Reservations the bot has booked over WhatsApp (dashboard backfill) ---
    if (url.pathname === '/reservations' && request.method === 'GET') {
        const raw = await env.WHATSAPP_KV.get('reservations:list');
        return json(raw ? JSON.parse(raw) : []);
    }

    return json({ error: 'Not found' }, 404);
}
