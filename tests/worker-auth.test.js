import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { timingSafeEqual, isValidIsoDate, validateBookingArgs } from '../worker/src/index.js';

const ORIGIN = 'https://oyo.theroyeffect.com';

function makeEnv(overrides = {}) {
    const store = new Map([['conv:index', JSON.stringify([{ phone: '+15551234567', lastBody: 'hi' }])]]);
    return {
        STAFF_API_KEY: 'correct-horse-battery-staple',
        ALLOWED_ORIGINS: `${ORIGIN}, http://localhost:5173`,
        TWILIO_AUTH_TOKEN: 'twilio-token',
        WHATSAPP_KV: {
            get: async (k) => store.get(k) ?? null,
            put: async (k, v) => { store.set(k, v); }
        },
        ...overrides
    };
}

function call(path, { method = 'GET', key, origin = ORIGIN, body, headers = {} } = {}, env = makeEnv()) {
    const h = { ...headers };
    if (origin) h.Origin = origin;
    if (key !== undefined) h.Authorization = `Bearer ${key}`;
    if (body) h['Content-Type'] = 'application/json';
    return worker.fetch(new Request(`https://bridge.example${path}`, {
        method, headers: h, body: body ? JSON.stringify(body) : undefined
    }), env);
}

test('dashboard routes reject requests with no key or a wrong key', async () => {
    for (const [path, method, body] of [
        ['/conversations', 'GET'],
        ['/messages?phone=%2B15551234567', 'GET'],
        ['/send', 'POST', { phone: '+15551234567', body: 'x' }],
        ['/conversations/tag', 'POST', { phone: '+15551234567', markRead: true }]
    ]) {
        assert.equal((await call(path, { method, body })).status, 401, `${path} without key`);
        assert.equal((await call(path, { method, body, key: 'wrong' })).status, 401, `${path} wrong key`);
    }
});

test('a valid key reads conversations', async () => {
    const res = await call('/conversations', { key: 'correct-horse-battery-staple' });
    assert.equal(res.status, 200);
    assert.equal((await res.json())[0].phone, '+15551234567');
});

test('fails closed when STAFF_API_KEY is not configured', async () => {
    const env = makeEnv({ STAFF_API_KEY: undefined });
    assert.equal((await call('/conversations', { key: '' }, env)).status, 503);
    assert.equal((await call('/conversations', { key: 'undefined' }, env)).status, 503);
});

test('CORS headers only go to allowed origins', async () => {
    const ok = await call('/conversations', { method: 'OPTIONS' });
    assert.equal(ok.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    assert.match(ok.headers.get('Access-Control-Allow-Headers'), /Authorization/);

    const evil = await call('/conversations', { method: 'OPTIONS', origin: 'https://evil.example' });
    assert.equal(evil.headers.get('Access-Control-Allow-Origin'), null);
});

test('Twilio webhook still needs a valid signature, not the staff key', async () => {
    const res = await worker.fetch(new Request('https://bridge.example/twilio/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Twilio-Signature': 'forged' },
        body: 'From=whatsapp%3A%2B15550000000&Body=hi'
    }), makeEnv());
    assert.equal(res.status, 403);
});

test('timingSafeEqual', () => {
    assert.equal(timingSafeEqual('abc', 'abc'), true);
    assert.equal(timingSafeEqual('abc', 'abd'), false);
    assert.equal(timingSafeEqual('abc', 'abcd'), false);
    assert.equal(timingSafeEqual('', ''), true);
});

test('guest portal isolates suite links and exchanges messages with the front office', async () => {
    const store = new Map();
    const env = makeEnv({
        WHATSAPP_KV: {
            get: async (key) => store.has(key) ? JSON.parse(store.get(key)) : null,
            put: async (key, value) => store.set(key, value),
            list: async ({ prefix }) => ({
                keys: [...store.keys()].filter(key => key.startsWith(prefix)).sort().map(name => ({ name })),
                list_complete: true
            })
        }
    });
    const staff = env.STAFF_API_KEY;
    const suite = '/guest-portal/11';
    const desk = '/staff' + suite;
    const send = (path, key, body) => call(path, { method: 'POST', key, body }, env);
    const read = (path, key) => call(path, { key }, env);
    const statement = { room: 11, guest: 'Guest', balance: 75, payments: [{ a: 25, t: 1700000000000 }], envelope: 'internal' };
    assert.equal((await send(desk + '?action=issue', 'wrong', statement)).status, 401);
    const { token } = await (await send(desk + '?action=issue', staff, statement)).json();
    assert.equal((await read(suite, 'wrong')).status, 401);
    assert.equal((await read('/guest-portal/12', token)).status, 401);
    assert.equal((await send(suite, token, { body: 'Can I extend my stay?', staff: true })).status, 200);
    assert.equal((await send(desk + '?thread=' + token, staff, { body: 'Yes, please visit the desk.' })).status, 200);
    assert.equal((await send(desk + '?action=update&thread=' + token, staff, { ...statement, balance: 50 })).status, 200);
    const data = await (await read(suite, token)).json();
    assert.equal(data.statement.balance, 50);
    assert.deepEqual(data.statement.payments, statement.payments);
    assert.equal(data.statement.envelope, undefined);
    assert.deepEqual(data.messages.map(message => message.staff).sort(), [false, true]);
    const next = await (await send(desk + '?action=issue', staff, { ...statement, guest: 'Next guest' })).json();
    assert.equal((await read(suite, token)).status, 401);
    assert.equal((await send(desk + '?thread=' + token, staff, { body: 'Old conversation' })).status, 409);
    assert.deepEqual((await (await read(suite, next.token)).json()).messages, []);
});

test('guest portal moves with the guest to another suite, keeping the link, chat and statement', async () => {
    const store = new Map();
    const env = makeEnv({
        WHATSAPP_KV: {
            get: async (key) => (store.has(key) ? JSON.parse(store.get(key)) : null),
            put: async (key, value) => { store.set(key, value); },
            delete: async (key) => { store.delete(key); },
            list: async ({ prefix }) => ({
                keys: [...store.keys()].filter((key) => key.startsWith(prefix)).sort().map((name) => ({ name })),
                list_complete: true
            })
        }
    });
    const staff = env.STAFF_API_KEY;
    const send = (path, key, body) => call(path, { method: 'POST', key, body }, env);
    const read = (path, key) => call(path, { key }, env);
    const statement = { room: 23, guest: 'Guest 23', balance: 40, payments: [{ a: 10, t: 1700000000000 }] };
    const { token } = await (await send('/staff/guest-portal/23?action=issue', staff, statement)).json();
    assert.equal((await send('/guest-portal/23', token, { body: 'Bring towels' })).status, 200);
    assert.equal((await send(`/staff/guest-portal/23?thread=${token}`, staff, { body: 'On the way' })).status, 200);
    // A WhatsApp conversation linked to suite 23, and one linked elsewhere.
    store.set('conv:index', JSON.stringify([
        { phone: '+15550000023', roomId: 23 },
        { phone: '+15550000099', roomId: 9 }
    ]));

    // Another guest's stale link on the target suite is replaced by the move.
    const previous = await (await send('/staff/guest-portal/24?action=issue', staff, { ...statement, room: 24, guest: 'Previous guest' })).json();

    // Staff only, and only to another suite.
    assert.equal((await send('/staff/guest-portal/23?action=move', 'wrong', { toRoom: 24 })).status, 401);
    assert.equal((await send('/staff/guest-portal/23?action=move', staff, { toRoom: 23 })).status, 400);

    const moved = await (await send('/staff/guest-portal/23?action=move', staff, { toRoom: 24 })).json();
    assert.equal(moved.moved, true);
    assert.equal(moved.room, 24);
    assert.equal(moved.token, token);

    // The old suite no longer has a dashboard; the new suite has the same link and chat.
    assert.equal((await read('/staff/guest-portal/23', staff)).status, 404);
    const atNew = await (await read('/staff/guest-portal/24', staff)).json();
    assert.equal(atNew.token, token);
    assert.equal(atNew.room, 24);
    assert.equal(atNew.statement.room, 24);
    assert.equal(atNew.statement.guest, 'Guest 23');
    assert.deepEqual(atNew.messages.map((m) => m.body), ['Bring towels', 'On the way']);
    assert.equal((await read('/guest-portal/24', previous.token)).status, 401);
    // The WhatsApp thread linked to the old suite follows the guest.
    const convIndex = JSON.parse(store.get('conv:index'));
    assert.equal(convIndex.find((c) => c.phone === '+15550000023').roomId, 24);
    assert.equal(convIndex.find((c) => c.phone === '+15550000099').roomId, 9);

    // The guest's saved link (old suite number) still signs in with the same code,
    // and the chat carries on in the new suite.
    const oldLink = await read('/guest-portal/23', token);
    assert.equal(oldLink.status, 200);
    const seenByGuest = await oldLink.json();
    assert.equal(seenByGuest.room, 24);
    assert.equal(seenByGuest.statement.room, 24);
    assert.equal(seenByGuest.messages.length, 2);
    // A suite the guest never stayed in still rejects the code.
    assert.equal((await read('/guest-portal/12', token)).status, 401);
    assert.equal((await send('/guest-portal/23', token, { body: 'Thank you' })).status, 200);
    await new Promise((resolve) => setTimeout(resolve, 5));
    assert.equal((await send(`/staff/guest-portal/24?thread=${token}`, staff, { body: 'Anytime' })).status, 200);
    assert.deepEqual((await (await read('/guest-portal/24', token)).json()).messages.map((m) => m.body),
        ['Bring towels', 'On the way', 'Thank you', 'Anytime']);

    // Moving a suite with no active link changes nothing.
    const empty = await (await send('/staff/guest-portal/30?action=move', staff, { toRoom: 31 })).json();
    assert.equal(empty.moved, false);
});

test('malformed JSON on staff POST routes returns 400 instead of 500', async () => {
    for (const path of ['/conversations/tag', '/send', '/sync/broadcast']) {
        const res = await worker.fetch(new Request(`https://bridge.example${path}`, {
            method: 'POST',
            headers: {
                Origin: ORIGIN,
                Authorization: 'Bearer correct-horse-battery-staple',
                'Content-Type': 'application/json'
            },
            body: '{not-json'
        }), makeEnv());
        assert.equal(res.status, 400, `${path} malformed JSON`);
        assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    }
});

test('isValidIsoDate and validateBookingArgs enforce calendar dates and ordering', () => {
    assert.equal(isValidIsoDate('2026-12-10'), true);
    assert.equal(isValidIsoDate('2026-02-30'), false);
    assert.equal(isValidIsoDate('12/10/2026'), false);

    const valid = {
        guestName: 'Jane Doe',
        phone: '+15551234567',
        checkIn: '2026-12-10',
        checkOut: '2026-12-12',
        partySize: 2
    };
    assert.equal(validateBookingArgs(valid), null);
    assert.ok(validateBookingArgs({ ...valid, checkOut: '2026-12-10' }));
    assert.ok(validateBookingArgs({ ...valid, checkIn: '2026-02-30' }));
    assert.ok(validateBookingArgs({ ...valid, guestName: '   ' }));
    assert.ok(validateBookingArgs({ ...valid, partySize: 0 }));
});

test('Twilio webhook deduplicates repeated MessageSid deliveries', async () => {
    const store = new Map([['conv:index', JSON.stringify([{ phone: '+15550000001', botActive: false }])]]);
    const env = makeEnv({
        WHATSAPP_KV: {
            get: async (k) => store.get(k) ?? null,
            put: async (k, v) => { store.set(k, v); }
        },
        SYNC_HUB: {
            idFromName: () => 'id',
            get: () => ({ fetch: async () => new Response('ok') })
        }
    });

    const formBody = 'From=whatsapp%3A%2B15550000001&Body=Hello&MessageSid=SM_DUP_123';
    const url = 'https://bridge.example/twilio/webhook';
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
        'raw', enc.encode('twilio-token'), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']
    );
    const sigPayload = `${url}BodyHelloFromwhatsapp:+15550000001MessageSidSM_DUP_123`;
    const mac = await crypto.subtle.sign('HMAC', key, enc.encode(sigPayload));
    const sig = btoa(String.fromCharCode(...new Uint8Array(mac)));

    const sendWebhook = () => worker.fetch(new Request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Twilio-Signature': sig },
        body: formBody
    }), env);

    assert.equal((await sendWebhook()).status, 200);
    assert.equal((await sendWebhook()).status, 200);

    const saved = JSON.parse(store.get('conv:+15550000001'));
    assert.equal(saved.length, 1);
    assert.equal(saved[0].id, 'SM_DUP_123');
});
