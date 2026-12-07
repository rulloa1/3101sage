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
