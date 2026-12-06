// Guest personal data must never reach a publicly readable ntfy.sh topic.
// The public topic's name is in this public repo, so anyone can subscribe.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import worker from '../worker/src/index.js';
import {
    PUBLIC_TOPIC,
    deriveSyncChannel,
    sealPayload,
    openPayload,
    readPublicMessage
} from '../src/services/syncCrypto.js';

const APP_SECRET = 'meta-app-secret';
const STAFF_KEY = 'staff-key';
const GUEST_PHONE = '15551234567';
const GUEST_NAME = 'Marisol Quintanilla';
const GUEST_TEXT = 'Hi, I need a room tonight for two';
const BOOKED_NAME = 'Dashiell Okonkwo';
const BOOKED_PHONE = '7135550199';
const STAFF_TEXT = 'Your room 214 is ready, see you at 3';

function makeEnv(ai) {
    const store = new Map();
    return {
        store,
        STAFF_API_KEY: STAFF_KEY,
        ALLOWED_ORIGINS: 'https://oyo.theroyeffect.com',
        NTFY_TOPIC: PUBLIC_TOPIC,
        META_APP_SECRET: APP_SECRET,
        META_ACCESS_TOKEN: 'meta-token',
        META_PHONE_NUMBER_ID: '1234567890',
        WHATSAPP_KV: {
            get: async (k) => store.get(k) ?? null,
            put: async (k, v) => { store.set(k, v); }
        },
        AI: ai
    };
}

// Records every ntfy.sh POST; answers Graph API sends.
function captureNetwork() {
    const ntfy = [];
    const original = globalThis.fetch;
    let n = 0;
    globalThis.fetch = async (url, init) => {
        const u = String(url);
        if (u.startsWith('https://ntfy.sh/')) {
            ntfy.push({ url: u, body: String(init.body) });
            return new Response('ok', { status: 200 });
        }
        if (u.includes('graph.facebook.com')) {
            n += 1;
            return new Response(JSON.stringify({ messages: [{ id: `wamid.out${n}` }] }), { status: 200 });
        }
        return new Response('ok', { status: 200 });
    };
    return { ntfy, restore: () => { globalThis.fetch = original; } };
}

async function postWebhook(env, text, id) {
    const body = JSON.stringify({
        entry: [{ changes: [{ value: {
            contacts: [{ wa_id: GUEST_PHONE, profile: { name: GUEST_NAME } }],
            messages: [{ from: GUEST_PHONE, id, type: 'text', text: { body: text } }]
        } }] }]
    });
    const pending = [];
    const res = await worker.fetch(new Request('https://bridge.example/meta/webhook', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'X-Hub-Signature-256': `sha256=${createHmac('sha256', APP_SECRET).update(body).digest('hex')}`
        },
        body
    }), env, { waitUntil: (p) => pending.push(p) });
    await Promise.all(pending);
    return res;
}

const FORBIDDEN = [GUEST_PHONE, GUEST_NAME, 'Marisol', GUEST_TEXT, 'room tonight', BOOKED_NAME, BOOKED_PHONE, STAFF_TEXT, '2027-01-'];

function assertContentFree(published) {
    assert.ok(published.length > 0, 'expected at least one ntfy ping');
    for (const { url, body } of published) {
        assert.equal(url, `https://ntfy.sh/${PUBLIC_TOPIC}`);
        const parsed = JSON.parse(body);
        assert.deepEqual(Object.keys(parsed), ['type'], `ping must carry only a type, got ${body}`);
        assert.ok(['WHATSAPP_UPDATED', 'RESERVATIONS_UPDATED'].includes(parsed.type), parsed.type);
        for (const s of FORBIDDEN) assert.ok(!body.includes(s), `ntfy payload leaked "${s}": ${body}`);
        assert.doesNotMatch(body, /\d{7,}/, 'no phone-number-like digits');
    }
}

test('worker: an incoming guest message and the bot reply publish only content-free pings', async () => {
    const env = makeEnv({ run: async () => ({ response: 'Happy to help! What dates?' }) });
    const net = captureNetwork();
    try {
        assert.equal((await postWebhook(env, GUEST_TEXT, 'wamid.P1')).status, 200);
    } finally {
        net.restore();
    }
    assertContentFree(net.ntfy);
    assert.equal(net.ntfy.length, 2, 'one ping for the guest message, one for the bot reply');
    // The data is still there for the authenticated API to serve.
    assert.match(env.store.get(`conv:+${GUEST_PHONE}`) || env.store.get(`conv:${GUEST_PHONE}`) || '', /room tonight/);
});

test('worker: a bot booking publishes RESERVATIONS_UPDATED with no guest details', async () => {
    let call = 0;
    const env = makeEnv({
        run: async () => {
            call += 1;
            if (call === 1) {
                return { tool_calls: [{ name: 'bookReservation', arguments: {
                    guestName: BOOKED_NAME, phone: BOOKED_PHONE, checkIn: '2027-01-10', checkOut: '2027-01-12', partySize: 2
                } }] };
            }
            return { response: 'Booked!' };
        }
    });
    const net = captureNetwork();
    try {
        await postWebhook(env, 'Yes, please book it', 'wamid.P2');
    } finally {
        net.restore();
    }
    assertContentFree(net.ntfy);
    assert.ok(net.ntfy.some((p) => JSON.parse(p.body).type === 'RESERVATIONS_UPDATED'));
    assert.match(env.store.get('reservations:list'), new RegExp(BOOKED_NAME), 'booking still stored for /reservations');
});

test('worker: a staff /send publishes only a content-free ping', async () => {
    const env = makeEnv(undefined);
    const net = captureNetwork();
    try {
        const res = await worker.fetch(new Request('https://bridge.example/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${STAFF_KEY}` },
            body: JSON.stringify({ phone: `+${GUEST_PHONE}`, body: STAFF_TEXT })
        }), env, { waitUntil() {} });
        assert.equal(res.status, 200);
    } finally {
        net.restore();
    }
    assertContentFree(net.ntfy);
});

test('worker source: no publishToNtfy call passes an object', () => {
    const src = readFileSync(new URL('../worker/src/index.js', import.meta.url), 'utf8');
    const calls = src.match(/await publishToNtfy\(env,[^)]*\)/g) || [];
    assert.ok(calls.length >= 4);
    for (const c of calls) assert.match(c, /^await publishToNtfy\(env, '[A-Z_]+'\)$/, c);
});

test('private channel: derived topic is not the public one and does not reveal the key', async () => {
    const ch = await deriveSyncChannel(STAFF_KEY);
    assert.notEqual(ch.topic, PUBLIC_TOPIC);
    assert.match(ch.topic, /^roomsync_[0-9a-f]{32}$/);
    assert.ok(!ch.topic.includes(STAFF_KEY));
    assert.equal((await deriveSyncChannel(STAFF_KEY)).topic, ch.topic, 'every staff device lands on the same topic');
    assert.notEqual((await deriveSyncChannel('other-key')).topic, ch.topic);
    assert.equal(await deriveSyncChannel(''), null);
});

test('private channel: staff sync payloads go out sealed, with no names or notes readable', async () => {
    const ch = await deriveSyncChannel(STAFF_KEY);
    const ledger = { type: 'LEDGER_SYNC', ledger: { folios: { 214: { guest: GUEST_NAME, charges: [{ label: 'Weekly', amount: 350 }], payments: [] } } } };
    const checkout = { type: 'CHECKOUT_LOG_SYNC', log: [{ id: 'c1', roomId: 214, guestName: BOOKED_NAME, fee: 0 }] };
    for (const payload of [ledger, checkout]) {
        const wire = await sealPayload(ch, payload);
        for (const s of FORBIDDEN) assert.ok(!wire.includes(s), `sealed payload leaked "${s}"`);
        assert.ok(!wire.includes('LEDGER_SYNC') && !wire.includes('CHECKOUT_LOG_SYNC'), 'even the type is hidden');
        assert.deepEqual(await openPayload(ch, wire), payload, 'staff devices still read it');
        assert.equal(await openPayload(await deriveSyncChannel('wrong-key'), wire), null, 'a wrong key reads nothing');
    }
});

test('private channel: a tampered message is dropped', async () => {
    const ch = await deriveSyncChannel(STAFF_KEY);
    const env = JSON.parse(await sealPayload(ch, { type: 'ROOM_UPDATE', roomId: 214, status: 'clean' }));
    const bytes = Buffer.from(env.ct, 'base64');
    bytes[0] ^= 1;
    assert.equal(await openPayload(ch, JSON.stringify({ ...env, ct: bytes.toString('base64') })), null);
});

test('private channel: a full 88-room snapshot fits under ntfy\'s 4 KB message limit', async () => {
    const ch = await deriveSyncChannel(STAFF_KEY);
    const rooms = Array.from({ length: 88 }, (_, i) => ({
        id: 101 + i, floor: 1 + Math.floor(i / 30), type: 'Queen Bed', status: 'clean', notes: '', cleaningStartedAt: null, updatedAt: 1765000000000 + i
    }));
    const wire = await sealPayload(ch, { type: 'FULL_SYNC', rooms, meta: { source: 'imported', generation: 3 } });
    assert.ok(wire.length < 4096, `sealed snapshot is ${wire.length} bytes`);
});

test('public topic: only doorbell types are accepted, and only their own fields survive', () => {
    for (const type of ['FULL_SYNC', 'LEDGER_SYNC', 'ROOM_UPDATE', 'CHECKOUT_LOG_SYNC', 'SYNC_REQUEST', 'WHATSAPP_MESSAGE', 'AGENT_RESERVATION_CREATED']) {
        assert.equal(readPublicMessage(JSON.stringify({ type, rooms: [], phone: GUEST_PHONE })), null, `${type} must be ignored from the public topic`);
    }
    assert.deepEqual(readPublicMessage(JSON.stringify({ type: 'WHATSAPP_UPDATED', phone: GUEST_PHONE, message: { body: GUEST_TEXT } })), { type: 'WHATSAPP_UPDATED' });
    const gr = readPublicMessage(JSON.stringify({ type: 'GUEST_REQUEST', roomId: 214, requestType: 'towels', label: 'Towels', note: '', guestName: GUEST_NAME }));
    assert.equal(gr.roomId, 214);
    assert.ok(!('guestName' in gr));
    assert.equal(readPublicMessage('not json'), null);
});

test('dashboard source: WhatsApp live updates come from a refetch, not from ntfy contents', () => {
    const app = readFileSync(new URL('../src/App.jsx', import.meta.url), 'utf8');
    assert.doesNotMatch(app, /WHATSAPP_MESSAGE/);
    assert.match(app, /data\.type === 'WHATSAPP_UPDATED'/);
    const sync = readFileSync(new URL('../src/services/syncService.js', import.meta.url), 'utf8');
    assert.match(sync, /sealPayload\(channel, payload\)/, 'staff payloads are sealed before posting');
    assert.match(sync, /readPublicMessage\(/, 'public-topic messages are filtered');
});
