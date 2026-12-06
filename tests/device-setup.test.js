import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/src/index.js';

const ORIGIN = 'https://oyo.theroyeffect.com';

function makeEnv() {
    const store = new Map();
    return {
        store,
        env: {
            STAFF_API_KEY: 'the-real-staff-key',
            ALLOWED_ORIGINS: ORIGIN,
            WHATSAPP_KV: {
                get: async (k) => store.get(k) ?? null,
                put: async (k, v) => { store.set(k, v); },
                delete: async (k) => { store.delete(k); }
            }
        }
    };
}

function post(env, path, body, key) {
    const headers = { 'Content-Type': 'application/json', Origin: ORIGIN };
    if (key) headers.Authorization = `Bearer ${key}`;
    return worker.fetch(new Request(`https://bridge.example${path}`, {
        method: 'POST', headers, body: JSON.stringify(body || {})
    }), env, { waitUntil() {} });
}

test('only a signed-in device can make a setup code', async () => {
    const { env } = makeEnv();
    assert.equal((await post(env, '/setup/issue', {})).status, 401);
    assert.equal((await post(env, '/setup/issue', {}, 'wrong')).status, 401);
    const res = await post(env, '/setup/issue', {}, 'the-real-staff-key');
    assert.equal(res.status, 200);
    const { code, expiresAt } = await res.json();
    assert.match(code, /^[A-Za-z0-9_-]{43}$/);
    assert.ok(expiresAt > Date.now());
});

test('a setup code signs in one device, once, and is never stored in the clear', async () => {
    const { env, store } = makeEnv();
    const { code } = await (await post(env, '/setup/issue', {}, 'the-real-staff-key')).json();
    assert.ok([...store.keys()].every(k => !k.includes(code)), 'only the hash is stored');
    assert.ok([...store.values()].every(v => !v.includes('the-real-staff-key')), 'the key is not copied into KV');

    const first = await post(env, '/setup/redeem', { code });
    assert.equal(first.status, 200);
    assert.equal((await first.json()).key, 'the-real-staff-key');
    assert.equal(first.headers.get('Access-Control-Allow-Origin'), ORIGIN);

    assert.equal((await post(env, '/setup/redeem', { code })).status, 410, 'second use is refused');
});

test('made-up, malformed and expired codes are refused', async () => {
    const { env, store } = makeEnv();
    assert.equal((await post(env, '/setup/redeem', { code: 'A'.repeat(43) })).status, 410);
    assert.equal((await post(env, '/setup/redeem', { code: 'short' })).status, 400);
    assert.equal((await post(env, '/setup/redeem', {})).status, 400);

    const { code } = await (await post(env, '/setup/issue', {}, 'the-real-staff-key')).json();
    const [k] = [...store.keys()];
    store.set(k, JSON.stringify({ expiresAt: Date.now() - 1 }));
    assert.equal((await post(env, '/setup/redeem', { code })).status, 410);
    assert.equal(store.size, 0, 'the expired code is cleaned up');
});
