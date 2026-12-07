// ROOMSYNC VOICE BOOKING AGENT
//
// A phone line that takes a room reservation by voice, end to end on
// Cloudflare: Twilio only supplies the phone number and carries the call
// audio — speech-to-text, the conversation itself, and text-to-speech all
// run on Workers AI through the Agents SDK's voice channel. Booked
// reservations are persisted atomically in VoiceBookingsStore (SQLite DO)
// and relayed privately to the authenticated staff sync hub on
// roomsync-whatsapp rather than publishing guest PII on public ntfy.sh.

import { Agent, routeAgentRequest, type Connection } from 'agents';
import { withVoice, WorkersAIFluxSTT, type TTSProvider, type VoiceTurnContext } from 'agents/voice';
import { TwilioAdapter } from '@cloudflare/voice-twilio';
import { streamText, tool } from 'ai';
import { createWorkersAI } from 'workers-ai-provider';
import { z } from 'zod';

const CALL_TOKEN_TTL_MS = 2 * 60 * 1000;

function allowedOrigins(env: Env): string[] {
    return (env.ALLOWED_ORIGINS || '')
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean);
}

function cors(resp: Response, request: Request, env: Env): Response {
    const origin = request.headers.get('Origin');
    if (origin && allowedOrigins(env).includes(origin)) {
        const headers = new Headers(resp.headers);
        headers.set('Access-Control-Allow-Origin', origin);
        headers.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
        headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        headers.set('Access-Control-Max-Age', '86400');
        headers.append('Vary', 'Origin');
        return new Response(resp.body, { status: resp.status, statusText: resp.statusText, headers });
    }
    return resp;
}

function timingSafeEqual(a: string, b: string): boolean {
    const enc = new TextEncoder();
    const x = enc.encode(a);
    const y = enc.encode(b);
    let diff = x.length ^ y.length;
    const len = Math.max(x.length, y.length);
    for (let i = 0; i < len; i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
    return diff === 0;
}

function checkStaffAuth(request: Request, env: Env): string | null {
    if (!env.STAFF_API_KEY) return 'not_configured';
    const header = request.headers.get('Authorization') || '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match || !timingSafeEqual(match[1].trim(), env.STAFF_API_KEY)) return 'unauthorized';
    return null;
}

function json(data: unknown, status = 200): Response {
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
}

function isValidIsoDate(value: string): boolean {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

async function verifyTwilioSignature(request: Request, authToken: string, fullUrl: string): Promise<boolean> {
    const signature = request.headers.get('X-Twilio-Signature');
    if (!signature || !authToken) return false;

    const formData = await request.clone().formData();
    const params: Record<string, string> = {};
    for (const [key, value] of formData.entries()) {
        params[key] = typeof value === 'string' ? value : value.name;
    }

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

async function signCallToken(secret: string, expMs: number): Promise<string> {
    const nonce = crypto.randomUUID();
    const payload = `${expMs}.${nonce}`;
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
        'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const sig = await crypto.subtle.sign('HMAC', key, enc.encode(payload));
    const hex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${payload}.${hex}`;
}

async function verifyCallToken(token: string | null, secret: string): Promise<boolean> {
    if (!token || !secret) return false;
    const parts = token.split('.');
    if (parts.length !== 3) return false;
    const [expStr, nonce, sigHex] = parts;
    const expMs = Number(expStr);
    if (!Number.isFinite(expMs) || expMs < Date.now() || !nonce) return false;

    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
        'raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
    );
    const sig = await crypto.subtle.sign('HMAC', key, enc.encode(`${expStr}.${nonce}`));
    const expectedHex = [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
    return timingSafeEqual(expectedHex, sigHex);
}

async function relayReservationToStaff(env: Env, reservation: Record<string, unknown>) {
    if (!env.WHATSAPP_SYNC_URL || !env.STAFF_API_KEY) return;
    try {
        const res = await fetch(env.WHATSAPP_SYNC_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${env.STAFF_API_KEY}`
            },
            body: JSON.stringify({ type: 'AGENT_RESERVATION_CREATED', reservation })
        });
        if (!res.ok) {
            console.error(JSON.stringify({ event: 'voice_sync_relay_failed', status: res.status }));
        }
    } catch (e) {
        console.error(JSON.stringify({
            event: 'voice_sync_relay_error',
            error: e instanceof Error ? e.message : String(e)
        }));
    }
}

// --- Durable Object atomic storage for voice reservations ----------------

export class VoiceBookingsStore {
    private ready = false;

    constructor(private ctx: DurableObjectState, private env: Env) {}

    private async ensureReady() {
        if (this.ready) return;
        await this.ctx.blockConcurrencyWhile(async () => {
            if (this.ready) return;
            const sql = this.ctx.storage.sql;
            sql.exec(`
                CREATE TABLE IF NOT EXISTS meta (
                    key TEXT PRIMARY KEY,
                    value TEXT NOT NULL
                );
                CREATE TABLE IF NOT EXISTS voice_reservations (
                    id TEXT PRIMARY KEY,
                    payload TEXT NOT NULL,
                    created_at INTEGER NOT NULL
                );
            `);
            const migrated = sql.exec("SELECT value FROM meta WHERE key = 'kv_migrated'").toArray()[0];
            if (!migrated && this.env.VOICE_KV) {
                try {
                    const raw = await this.env.VOICE_KV.get('voice:list');
                    const list = raw ? JSON.parse(raw) : [];
                    if (Array.isArray(list)) {
                        for (const item of list) {
                            if (!item?.id) continue;
                            sql.exec(
                                'INSERT OR IGNORE INTO voice_reservations (id, payload, created_at) VALUES (?, ?, ?)',
                                String(item.id),
                                JSON.stringify(item),
                                Number(item.createdAt) || 0
                            );
                        }
                    }
                } catch (e) {
                    console.error(JSON.stringify({ event: 'voice_kv_backfill_error', error: String(e) }));
                }
                sql.exec("INSERT OR REPLACE INTO meta (key, value) VALUES ('kv_migrated', '1')");
            }
            this.ready = true;
        });
    }

    async fetch(request: Request): Promise<Response> {
        await this.ensureReady();
        const url = new URL(request.url);
        const sql = this.ctx.storage.sql;

        if (url.pathname === '/do/reservations' && request.method === 'GET') {
            const rows = sql.exec('SELECT payload FROM voice_reservations ORDER BY created_at ASC LIMIT 500').toArray();
            return json(rows.map((r) => JSON.parse(String(r.payload))));
        }

        if (url.pathname === '/do/reservations' && request.method === 'POST') {
            const reservation = (await request.json()) as { id: string; createdAt: number };
            sql.exec(
                'INSERT OR REPLACE INTO voice_reservations (id, payload, created_at) VALUES (?, ?, ?)',
                reservation.id,
                JSON.stringify(reservation),
                Number(reservation.createdAt) || Date.now()
            );
            sql.exec(`
                DELETE FROM voice_reservations WHERE id NOT IN (
                    SELECT id FROM voice_reservations ORDER BY created_at DESC LIMIT 500
                )
            `);
            return json({ ok: true, reservation });
        }

        return json({ error: 'Not found' }, 404);
    }
}

// --- raw-PCM text-to-speech ---------------------------------------------
class TwilioPCMTTS implements TTSProvider {
    constructor(private ai: Ai) {}

    async synthesize(text: string, signal?: AbortSignal): Promise<ArrayBuffer | null> {
        const response = (await this.ai.run(
            '@cf/deepgram/aura-2-en',
            { text, speaker: 'asteria', encoding: 'linear16', sample_rate: 16000, container: 'none' },
            { returnRawResponse: true, ...(signal ? { signal } : {}) }
        )) as Response;

        if (!response.ok) {
            console.error(JSON.stringify({ event: 'tts_synth_failed', status: response.status }));
            return null;
        }
        return response.arrayBuffer();
    }
}

// --- booking -------------------------------------------------------------

interface BookingArgs {
    guestName: string;
    phone: string;
    checkIn: string;
    checkOut: string;
    partySize: number;
    roomNote?: string;
}

async function createVoiceReservation(env: Env, args: BookingArgs) {
    const reservation = {
        id: `R_voice_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        roomId: null,
        guestName: args.guestName.trim().slice(0, 80),
        phone: args.phone.trim().slice(0, 32),
        checkIn: args.checkIn.slice(0, 10),
        checkOut: args.checkOut.slice(0, 10),
        rate: 0,
        source: 'direct',
        channel: 'voice',
        status: 'upcoming',
        notes: args.roomNote
            ? `Booked by phone — ${args.roomNote} (party of ${args.partySize})`
            : `Booked by phone (party of ${args.partySize})`,
        createdAt: Date.now(),
        waitingForKeyAt: null,
        keyEtaMinutes: null,
        checkedInAt: null,
        checkedOutAt: null
    };

    const stub = env.VoiceBookingsStore.get(env.VoiceBookingsStore.idFromName('global'));
    await stub.fetch('https://do.internal/do/reservations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reservation)
    });

    await relayReservationToStaff(env, reservation);

    return reservation;
}

function buildSystemPrompt(): string {
    const today = new Date().toISOString().slice(0, 10);
    return `You are the phone booking line for 3101 Sage Rd, a hotel.
Today's date is ${today} (UTC). Use this date when converting relative spoken
dates like "tonight", "tomorrow", or "this Friday" into YYYY-MM-DD.
Speak naturally and briefly, like a front-desk agent on the phone — short
sentences, no reading back of raw data unless confirming a booking.

Collect, one or two at a time (don't interrogate the caller with a list):
- the guest's full name
- a callback phone number
- check-in date and check-out date (check-out must be after check-in)
- how many guests are staying

A room-type preference is optional — ask once, move on if they don't have one.

Once you have all four required details, read them back in one sentence and
ask the caller to confirm before booking anything. Only call bookReservation
after the caller clearly confirms ("yes", "that's right", "correct", etc.).
After it succeeds, tell the caller it's booked and that the front desk will
have everything ready, then let the call end naturally.

If the caller asks something you can't help with (rates, availability for a
specific room type, general questions), tell them the front desk can help
with that when they call back or arrive, and steer back to finishing the
booking if one is in progress.`;
}

const VoiceAgent = withVoice(Agent);

export class ReservationVoiceAgent extends VoiceAgent<Env> {
    transcriber = new WorkersAIFluxSTT(this.env.AI);
    tts = new TwilioPCMTTS(this.env.AI);

    async onCallStart(connection: Connection) {
        await this.speak(
            connection,
            "Thanks for calling 3101 Sage Rd. I can help book your stay — what dates are you looking at?"
        );
    }

    async onTurn(transcript: string, context: VoiceTurnContext) {
        const workersAi = createWorkersAI({ binding: this.env.AI });

        const result = streamText({
            model: workersAi('@cf/deepseek-ai/deepseek-v4.1-flash-1017'),
            system: buildSystemPrompt(),
            messages: [
                ...context.messages.map((m) => ({
                    role: m.role as 'user' | 'assistant',
                    content: m.content
                })),
                { role: 'user' as const, content: transcript }
            ],
            tools: {
                bookReservation: tool({
                    description:
                        'Create the confirmed room reservation. Call this only after the caller has verbally confirmed the booking details are correct.',
                    inputSchema: z.object({
                        guestName: z.string().describe('Full name of the guest'),
                        phone: z.string().describe('Callback phone number the guest stated'),
                        checkIn: z.string().describe('Check-in date, as YYYY-MM-DD'),
                        checkOut: z.string().describe('Check-out date, as YYYY-MM-DD'),
                        partySize: z.number().int().min(1).describe('Number of guests staying'),
                        roomNote: z.string().optional().describe('Any room type preference or special request mentioned')
                    }),
                    execute: async (args) => {
                        if (!args.guestName.trim() || !args.phone.trim()) {
                            return { error: 'Guest name and callback phone number are required.' };
                        }
                        if (!isValidIsoDate(args.checkIn) || !isValidIsoDate(args.checkOut)) {
                            return { error: 'Dates must be valid YYYY-MM-DD calendar dates.' };
                        }
                        if (args.checkOut <= args.checkIn) {
                            return { error: 'Check-out date must be after check-in date.' };
                        }
                        const reservation = await createVoiceReservation(this.env, args);
                        return { confirmationId: reservation.id, status: 'booked' };
                    }
                })
            }
        });

        return result.textStream;
    }
}

// --- fetch handler ---------------------------------------------------------

export default {
    async fetch(request: Request, env: Env): Promise<Response> {
        try {
            const response = await route(request, env);
            if (response.status === 101) return response;
            return cors(response, request, env);
        } catch (error) {
            console.error(JSON.stringify({
                event: 'voice_worker_error',
                path: new URL(request.url).pathname,
                error: error instanceof Error ? error.message : String(error)
            }));
            return cors(json({ error: 'Internal server error' }, 500), request, env);
        }
    }
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204 });

    // Twilio Voice webhook: verify Twilio signature when TWILIO_AUTH_TOKEN is
    // configured and issue a short-lived signed token for the Media Stream WS.
    if (url.pathname === '/voice/answer' && request.method === 'POST') {
        let streamUrl = `wss://${url.host}/twilio`;
        if (env.TWILIO_AUTH_TOKEN) {
            const valid = await verifyTwilioSignature(request, env.TWILIO_AUTH_TOKEN, request.url);
            if (!valid) return new Response('Invalid signature', { status: 403 });
            const token = await signCallToken(env.TWILIO_AUTH_TOKEN, Date.now() + CALL_TOKEN_TTL_MS);
            streamUrl = `wss://${url.host}/twilio?token=${encodeURIComponent(token)}`;
        } else {
            console.warn(JSON.stringify({ event: 'twilio_auth_token_missing', path: '/voice/answer' }));
        }
        const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Connect><Stream url="${streamUrl}"/></Connect></Response>`;
        return new Response(twiml, { headers: { 'Content-Type': 'application/xml' } });
    }

    // Twilio Media Streams WebSocket.
    if (url.pathname === '/twilio') {
        if (env.TWILIO_AUTH_TOKEN) {
            const ok = await verifyCallToken(url.searchParams.get('token'), env.TWILIO_AUTH_TOKEN);
            if (!ok) return new Response('Unauthorized stream', { status: 403 });
        }
        return TwilioAdapter.handleRequest(request, env as unknown as Record<string, unknown>, 'ReservationVoiceAgent');
    }

    // Dashboard API: staff only.
    const authError = checkStaffAuth(request, env);
    if (authError === 'not_configured') {
        return json({ error: 'STAFF_API_KEY is not set on this Worker — see voice-worker/README.md' }, 503);
    }
    if (authError) return json({ error: 'unauthorized' }, 401);

    if (url.pathname === '/voice/reservations' && request.method === 'GET') {
        const stub = env.VoiceBookingsStore.get(env.VoiceBookingsStore.idFromName('global'));
        return stub.fetch('https://do.internal/do/reservations');
    }

    return (await routeAgentRequest(request, env)) ?? json({ error: 'Not found' }, 404);
}
