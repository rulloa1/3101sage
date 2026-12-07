// ROOMSYNC VOICE BOOKING AGENT
//
// A phone line that takes a room reservation by voice, end to end on
// Cloudflare: Twilio only supplies the phone number and carries the call
// audio — speech-to-text, the conversation itself, and text-to-speech all
// run on Workers AI through the Agents SDK's voice channel. A booked
// reservation is written here and relayed through the RoomSync Worker's
// authenticated SyncHub (POST /sync/broadcast with the staff key), landing in
// the Reservations tab the same way a phone-in taken by staff would, just
// tagged `channel: "voice"`. It never goes over a public channel.
//
// See README.md for the one-time Twilio Voice + Cloudflare setup this needs.

import { Agent, routeAgentRequest, type Connection } from 'agents';
import { withVoice, WorkersAIFluxSTT, type TTSProvider, type VoiceTurnContext } from 'agents/voice';
import { TwilioAdapter } from '@cloudflare/voice-twilio';
import { streamText, tool } from 'ai';
import { createWorkersAI } from 'workers-ai-provider';
import { z } from 'zod';
import { timingSafeEqual, verifyTwilioSignature, issueStreamToken, verifyStreamToken } from './twilioAuth.js';

interface Env {
    AI: Ai;
    VOICE_KV: KVNamespace;
    SYNC_RELAY_URL: string;
    ALLOWED_ORIGINS: string;
    STAFF_API_KEY: string;
    TWILIO_AUTH_TOKEN: string;
    ReservationVoiceAgent: DurableObjectNamespace;
}

// --- shared helpers (same pattern as worker/src/index.js) ---------------

function allowedOrigins(env: Env): string[] {
    return (env.ALLOWED_ORIGINS || '')
        .split(',')
        .map((o) => o.trim().replace(/\/+$/, ''))
        .filter(Boolean);
}

function cors(resp: Response, request: Request, env: Env): Response {
    const origin = request.headers.get('Origin');
    if (origin && allowedOrigins(env).includes(origin)) {
        resp.headers.set('Access-Control-Allow-Origin', origin);
        resp.headers.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
        resp.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        resp.headers.set('Access-Control-Max-Age', '86400');
        resp.headers.append('Vary', 'Origin');
    }
    return resp;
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

// Live update for open dashboards. A dropped update still leaves the booking
// in KV, and the dashboard pulls /voice/reservations, so nothing is lost.
async function publishToRelay(env: Env, message: Record<string, unknown>) {
    if (!env.SYNC_RELAY_URL || !env.STAFF_API_KEY) return;
    try {
        await fetch(`${env.SYNC_RELAY_URL.replace(/\/+$/, '')}/sync/broadcast`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.STAFF_API_KEY}` },
            body: JSON.stringify(message)
        });
    } catch (e) {
        // Best effort; see above.
    }
}

// --- raw-PCM text-to-speech ---------------------------------------------
// WorkersAITTS (the SDK default) returns MP3, which the Twilio adapter can't
// re-encode to the mulaw the phone network needs. Calling the TTS model
// directly with linear16 PCM output is what the adapter expects.
class TwilioPCMTTS implements TTSProvider {
    constructor(private ai: Ai) {}

    async synthesize(text: string, signal?: AbortSignal): Promise<ArrayBuffer | null> {
        const response = (await this.ai.run(
            '@cf/deepgram/aura-2-en',
            { text, speaker: 'asteria', encoding: 'linear16', sample_rate: 16000, container: 'none' },
            { returnRawResponse: true, ...(signal ? { signal } : {}) }
        )) as Response;

        if (!response.ok) {
            console.error('[TwilioPCMTTS] synth failed:', await response.text());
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
        guestName: args.guestName.slice(0, 80),
        phone: args.phone.slice(0, 32),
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

    const raw = await env.VOICE_KV.get('voice:list');
    const list = raw ? JSON.parse(raw) : [];
    list.push(reservation);
    await env.VOICE_KV.put('voice:list', JSON.stringify(list.slice(-500)));

    await publishToRelay(env, { type: 'AGENT_RESERVATION_CREATED', reservation });

    return reservation;
}

const SYSTEM_PROMPT = `You are the phone booking line for 3101 Sage Rd, a hotel.
Speak naturally and briefly, like a front-desk agent on the phone — short
sentences, no reading back of raw data unless confirming a booking.

Collect, one or two at a time (don't interrogate the caller with a list):
- the guest's full name
- a callback phone number
- check-in date and check-out date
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
            system: SYSTEM_PROMPT,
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
        const response = await route(request, env);
        return cors(response, request, env);
    }
} satisfies ExportedHandler<Env>;

async function route(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204 });

    // Twilio Voice webhook: answer the call, open a media stream back here.
    // Only a request Twilio signed is answered, and the stream URL carries a
    // two-minute token so nobody else can open a stream (see twilioAuth.js).
    if (url.pathname === '/voice/answer' && request.method === 'POST') {
        if (!env.TWILIO_AUTH_TOKEN) return json({ error: 'TWILIO_AUTH_TOKEN is not set on this Worker' }, 503);
        if (!(await verifyTwilioSignature(request, env.TWILIO_AUTH_TOKEN, request.url))) {
            return new Response('Invalid signature', { status: 403 });
        }
        const streamUrl = `wss://${url.host}/twilio/${await issueStreamToken(env.TWILIO_AUTH_TOKEN)}`;
        const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Connect><Stream url="${streamUrl}"/></Connect></Response>`;
        return new Response(twiml, { headers: { 'Content-Type': 'application/xml' } });
    }

    // The Media Stream WebSocket itself — the adapter owns this path:
    // decodes Twilio's 8kHz mulaw, re-encodes the agent's replies back to it,
    // and routes each call to its own ReservationVoiceAgent instance by CallSid.
    const stream = url.pathname.match(/^\/twilio(?:\/([^/]*))?$/);
    if (stream) {
        if (!(await verifyStreamToken(env.TWILIO_AUTH_TOKEN, stream[1]))) {
            return new Response('Forbidden', { status: 403 });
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
        const raw = await env.VOICE_KV.get('voice:list');
        return json(raw ? JSON.parse(raw) : []);
    }

    return (await routeAgentRequest(request, env)) ?? json({ error: 'Not found' }, 404);
}
