import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import worker, { FALLBACK_REPLY } from '../worker/src/index.js';

const APP_SECRET = 'meta-app-secret';

function makeEnv(overrides = {}) {
    const store = new Map();
    return {
        store,
        STAFF_API_KEY: 'staff-key',
        ALLOWED_ORIGINS: 'https://oyo.theroyeffect.com',
        NTFY_TOPIC: 'test-topic',
        META_APP_SECRET: APP_SECRET,
        META_ACCESS_TOKEN: 'meta-token',
        META_PHONE_NUMBER_ID: '1234567890',
        WHATSAPP_KV: {
            get: async (k) => store.get(k) ?? null,
            put: async (k, v) => { store.set(k, v); }
        },
        ...overrides
    };
}

function metaPayload(id, text = 'Hi, do you have a room tonight?') {
    return JSON.stringify({
        entry: [{
            changes: [{
                value: {
                    contacts: [{ wa_id: '15551234567', profile: { name: 'Test Guest' } }],
                    messages: [{ from: '15551234567', id, type: 'text', text: { body: text } }]
                }
            }]
        }]
    });
}

function signed(body) {
    return `sha256=${createHmac('sha256', APP_SECRET).update(body).digest('hex')}`;
}

// Runs the request and waits for the bot work the Worker hands to waitUntil.
async function postWebhook(env, body) {
    const pending = [];
    const ctx = { waitUntil: (p) => pending.push(p) };
    const response = await worker.fetch(new Request('https://bridge.example/meta/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': signed(body) },
        body
    }), env, ctx);
    await Promise.all(pending);
    return response;
}

// Captures outgoing Graph API sends; swallows the ntfy relay.
function mockFetch() {
    const sent = [];
    const original = globalThis.fetch;
    globalThis.fetch = async (url, init) => {
        if (String(url).includes('graph.facebook.com')) {
            sent.push(JSON.parse(init.body));
            return new Response(JSON.stringify({ messages: [{ id: `wamid.out${sent.length}` }] }), { status: 200 });
        }
        return new Response('ok', { status: 200 });
    };
    return { sent, restore: () => { globalThis.fetch = original; } };
}

test('a retried Meta webhook is stored once and answered once', async () => {
    const env = makeEnv({ AI: { run: async () => ({ response: 'Happy to help! What dates?' }) } });
    const net = mockFetch();
    try {
        const body = metaPayload('wamid.IN1');
        assert.equal((await postWebhook(env, body)).status, 200);
        assert.equal((await postWebhook(env, body)).status, 200);

        const conv = JSON.parse(env.store.get('conv:+15551234567'));
        assert.equal(conv.filter((m) => m.direction === 'in').length, 1, 'retry must not duplicate the guest message');
        assert.equal(net.sent.length, 1, 'retry must not make the bot answer twice');
    } finally {
        net.restore();
    }
});

test('the guest still gets a reply when Workers AI fails', async () => {
    const env = makeEnv({ AI: { run: async () => { throw new Error('AI quota exceeded'); } } });
    const net = mockFetch();
    const originalError = console.error;
    console.error = () => {};
    try {
        await postWebhook(env, metaPayload('wamid.IN2'));
        assert.equal(net.sent.length, 1);
        assert.equal(net.sent[0].text.body, FALLBACK_REPLY);
        const conv = JSON.parse(env.store.get('conv:+15551234567'));
        assert.equal(conv.at(-1).body, FALLBACK_REPLY);
    } finally {
        console.error = originalError;
        net.restore();
    }
});

test('the guest still gets a reply when the AI binding is missing', async () => {
    const env = makeEnv();
    const net = mockFetch();
    const originalError = console.error;
    console.error = () => {};
    try {
        await postWebhook(env, metaPayload('wamid.IN3'));
        assert.equal(net.sent[0]?.text.body, FALLBACK_REPLY);
    } finally {
        console.error = originalError;
        net.restore();
    }
});

test('a forged Meta webhook is rejected', async () => {
    const env = makeEnv();
    const body = metaPayload('wamid.FORGED');
    const response = await worker.fetch(new Request('https://bridge.example/meta/webhook', {
        method: 'POST',
        headers: { 'X-Hub-Signature-256': 'sha256=deadbeef' },
        body
    }), env, { waitUntil() {} });
    assert.equal(response.status, 403);
    assert.equal(env.store.size, 0);
});

test('dashboard API responses are never cached', async () => {
    const env = makeEnv();
    const response = await worker.fetch(new Request('https://bridge.example/conversations', {
        headers: { Authorization: 'Bearer staff-key' }
    }), env, { waitUntil() {} });
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
});
