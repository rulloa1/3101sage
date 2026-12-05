// The Worker's durable sign-in routes: what the arrival page posts, and what
// the desk board reads when it opens. Storage is KV, one key per suite.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../arrival-worker/src/index.js';

function fakeKv() {
    const store = new Map();
    return {
        store,
        async get(key) {
            return store.has(key) ? store.get(key) : null;
        },
        async put(key, value) {
            store.set(key, value);
        },
        async list({ prefix = '' } = {}) {
            return {
                keys: [...store.keys()].filter((k) => k.startsWith(prefix)).map((name) => ({ name })),
                list_complete: true
            };
        }
    };
}

let ipCounter = 0;
function call(path, { method = 'POST', body, env, ip = `signin-ip-${++ipCounter}` } = {}) {
    return worker.fetch(
        new Request(`https://worker.example${path}`, {
            method,
            headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
            body: body === undefined ? undefined : JSON.stringify(body)
        }),
        env
    );
}

test('a sign-in is stored and read back for the suite that scanned', async () => {
    const SIGNIN_KV = fakeKv();
    const at = Date.parse('2026-12-05T08:42:00Z');

    const res = await call('/signin', { body: { room: 6, signedInAt: at }, env: { SIGNIN_KV } });
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, room: 6, at });

    const list = await call('/signins', { method: 'GET', env: { SIGNIN_KV } });
    assert.equal(list.status, 200);
    assert.deepEqual(await list.json(), { ok: true, signins: [{ room: 6, at }] });
});

test('the newest scan wins, and other suites are kept', async () => {
    const SIGNIN_KV = fakeKv();
    await call('/signin', { body: { room: 6, signedInAt: 1000 }, env: { SIGNIN_KV } });
    await call('/signin', { body: { room: 7, signedInAt: 2000 }, env: { SIGNIN_KV } });
    await call('/signin', { body: { room: 6, signedInAt: 3000 }, env: { SIGNIN_KV } });

    const { signins } = await (await call('/signins', { method: 'GET', env: { SIGNIN_KV } })).json();
    assert.deepEqual(signins, [
        { room: 7, at: 2000 },
        { room: 6, at: 3000 }
    ]);
});

test('junk suites are refused instead of being written', async () => {
    const SIGNIN_KV = fakeKv();
    for (const room of [null, '', 'abc', '0', '1234', '10.5', { suite: 6 }]) {
        const res = await call('/signin', { body: { room, signedInAt: 1000 }, env: { SIGNIN_KV } });
        assert.equal(res.status, 400, `expected ${JSON.stringify(room)} to be refused`);
    }
    assert.equal(SIGNIN_KV.store.size, 0);
});

test('a worker with no KV says so, rather than pretending to have stored it', async () => {
    const res = await call('/signin', { body: { room: 6, signedInAt: 1000 }, env: {} });
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { ok: false, reason: 'storage_not_configured' });

    const list = await call('/signins', { method: 'GET', env: {} });
    assert.equal(list.status, 503);
});

test('a foreign origin cannot write a sign-in', async () => {
    const SIGNIN_KV = fakeKv();
    const res = await worker.fetch(
        new Request('https://worker.example/signin', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', Origin: 'https://evil.example' },
            body: JSON.stringify({ room: 6, signedInAt: 1000 })
        }),
        { SIGNIN_KV, ALLOWED_ORIGINS: 'https://oyo.theroyeffect.com' }
    );
    assert.equal(res.status, 403);
    assert.equal(SIGNIN_KV.store.size, 0);
});
