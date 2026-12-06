import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { keyFromProtocols, buildGuestRequest, SyncHub } from '../worker/src/index.js';

const ORIGIN = 'https://oyo.theroyeffect.com';
const KEY = 'k3y+/with=signs';
const b64url = (s) => Buffer.from(s).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function makeEnv() {
    const hubCalls = [];
    return {
        hubCalls,
        STAFF_API_KEY: KEY,
        ALLOWED_ORIGINS: ORIGIN,
        SYNC_HUB: {
            idFromName: (name) => name,
            get: () => ({
                fetch: async (url, init) => {
                    hubCalls.push({ url: String(url), init });
                    return new Response('ok');
                }
            })
        }
    };
}

function upgrade({ key, origin = ORIGIN, protocol } = {}, env = makeEnv()) {
    const headers = { Upgrade: 'websocket' };
    if (origin) headers.Origin = origin;
    headers['Sec-WebSocket-Protocol'] = protocol ?? (key === undefined ? 'roomsync' : `roomsync, key.${b64url(key)}`);
    return worker.fetch(new Request('https://bridge.example/sync/ws', { headers }), env).then((res) => ({ res, env }));
}

test('the key is read back from the subprotocol', () => {
    assert.equal(keyFromProtocols(`roomsync, key.${b64url(KEY)}`), KEY);
    assert.equal(keyFromProtocols('roomsync'), '');
    assert.equal(keyFromProtocols('chat'), null);
});

test('sync socket: wrong key, no key and other sites are refused before reaching the hub', async () => {
    for (const [opts, status] of [
        [{ key: 'wrong' }, 401],
        [{}, 401],
        [{ key: KEY, origin: 'https://evil.example' }, 403],
        [{ protocol: 'chat' }, 400]
    ]) {
        const { res, env } = await upgrade(opts);
        assert.equal(res.status, status, JSON.stringify(opts));
        assert.equal(env.hubCalls.length, 0);
    }
});

test('sync socket: the right key is passed to the hub', async () => {
    const { env } = await upgrade({ key: KEY });
    assert.equal(env.hubCalls.length, 1);
    assert.match(env.hubCalls[0].url, /\/connect$/);
});

test('guest requests are rebuilt from known fields only', () => {
    const msg = buildGuestRequest({ roomId: '12', requestType: 'towels', label: 'Fresh\nTowels', note: 'x'.repeat(900), type: 'FULL_SYNC', rooms: [] }, 1000);
    assert.equal(msg.type, 'GUEST_REQUEST');
    assert.equal(msg.roomId, 12);
    assert.equal(msg.label, 'Fresh Towels');
    assert.equal(msg.note.length, 500);
    assert.equal(msg.rooms, undefined);
    assert.equal(buildGuestRequest({ roomId: 12, requestType: 'LEDGER_SYNC' }), null);
    assert.equal(buildGuestRequest({ roomId: 0, requestType: 'towels' }), null);
    assert.equal(buildGuestRequest(null), null);
});

test('guest route needs no key and forwards a clean message', async () => {
    const env = makeEnv();
    const res = await worker.fetch(new Request('https://bridge.example/guest/request', {
        method: 'POST',
        headers: { Origin: ORIGIN, 'Content-Type': 'application/json' },
        body: JSON.stringify({ roomId: 5, requestType: 'dnd' })
    }), env);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('Access-Control-Allow-Origin'), ORIGIN);
    const sent = JSON.parse(env.hubCalls[0].init.body);
    assert.equal(sent.type, 'GUEST_REQUEST');
    assert.equal(sent.senderId, 'guest');
});

test('/sync/check needs the key', async () => {
    const env = makeEnv();
    const check = (key) => worker.fetch(new Request('https://bridge.example/sync/check', { headers: { Authorization: `Bearer ${key}` } }), env);
    assert.equal((await check('nope')).status, 401);
    assert.equal((await check(KEY)).status, 200);
});

function fakeHub() {
    const sockets = [];
    const ctx = { getWebSockets: () => sockets, setWebSocketAutoResponse() {}, acceptWebSocket: (ws) => sockets.push(ws) };
    const hub = new SyncHub(ctx, {});
    const socket = () => { const ws = { got: [], send(m) { this.got.push(m); } }; sockets.push(ws); return ws; };
    return { hub, socket };
}

test('hub relays valid messages to everyone but the sender, and drops junk', () => {
    const { hub, socket } = fakeHub();
    const a = socket(); const b = socket(); const c = socket();
    hub.webSocketMessage(a, JSON.stringify({ type: 'ROOM_UPDATE', roomId: 9 }));
    hub.webSocketMessage(a, 'not json');
    hub.webSocketMessage(a, JSON.stringify({ hello: 1 }));
    hub.webSocketMessage(a, JSON.stringify({ type: 'X', pad: 'x'.repeat(1024 * 1024) }));
    assert.equal(a.got.length, 0);
    assert.equal(b.got.length, 1);
    assert.equal(c.got.length, 1);
});

test('hub limits guest requests per address and in total', () => {
    const { hub } = fakeHub();
    const results = Array.from({ length: 10 }, () => hub.allowGuest('1.1.1.1', 1000));
    assert.deepEqual(results, [true, true, true, true, true, true, true, true, false, false]);
    assert.equal(hub.allowGuest('2.2.2.2', 1000), true, 'another address still gets through');
    assert.equal(hub.allowGuest('1.1.1.1', 1000 + 11 * 60 * 1000), true, 'limit resets after 10 minutes');
    let total = 0;
    for (let i = 0; i < 200; i++) if (hub.allowGuest(`10.0.0.${i}`, 5_000_000)) total++;
    assert.equal(total, 120);
});

test('a room-card sign-in is accepted with only the suite and a sane time', () => {
    const now = 10_000_000;
    const ok = buildGuestRequest({ type: 'ARRIVAL_SIGNIN', roomId: 6, signedInAt: now - 1000, note: 'x' }, now);
    assert.deepEqual(ok, { type: 'ARRIVAL_SIGNIN', roomId: 6, signedInAt: now - 1000 });
    assert.equal(buildGuestRequest({ type: 'ARRIVAL_SIGNIN', roomId: 6, signedInAt: 1 }, now).signedInAt, now);
    assert.equal(buildGuestRequest({ type: 'ARRIVAL_SIGNIN', roomId: 'abc' }, now), null);
});
