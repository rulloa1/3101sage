// The desk board's reader for Worker-stored sign-ins: what it accepts, what it
// throws away, and that a broken backend just means "nothing new".
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { fetchSignIns } from '../src/services/arrivalSignInService.js';

const calls = [];

function stubFetch(reply) {
    globalThis.fetch = async (url, init = {}) => {
        calls.push({ url: String(url), method: init.method, cache: init.cache });
        if (typeof reply === 'function') return reply();
        return reply;
    };
}

const jsonResponse = (body, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

beforeEach(() => {
    calls.length = 0;
});

test('reads the stored sign-ins, keeping only a suite and a time', async () => {
    stubFetch(jsonResponse({
        ok: true,
        signins: [
            { room: 6, at: 2000 },
            { room: '7', at: '3000' },
            { room: 'abc', at: 4000 },
            { room: 0, at: 5000 },
            { room: 8, at: 0 },
            { room: 9 },
            null
        ]
    }));

    assert.deepEqual(await fetchSignIns('https://worker.example/'), [
        { room: 6, at: 2000 },
        { room: 7, at: 3000 }
    ]);
    assert.equal(calls[0].url, 'https://worker.example/signins', 'trailing slash is not doubled');
    assert.equal(calls[0].cache, 'no-store');
});

test('no backend configured means no request and nothing to show', async () => {
    stubFetch(() => {
        throw new Error('should not be called');
    });
    assert.deepEqual(await fetchSignIns(''), []);
    assert.equal(calls.length, 0);
});

test('a broken or unhappy backend yields an empty list, never a throw', async () => {
    stubFetch(() => jsonResponse({ ok: false }, 503));
    assert.deepEqual(await fetchSignIns('https://worker.example'), []);

    stubFetch(() => {
        throw new Error('offline');
    });
    assert.deepEqual(await fetchSignIns('https://worker.example'), []);

    stubFetch(jsonResponse({ ok: true, signins: 'not-a-list' }));
    assert.deepEqual(await fetchSignIns('https://worker.example'), []);
});
