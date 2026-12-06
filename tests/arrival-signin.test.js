import test from 'node:test';
import assert from 'node:assert/strict';

// syncService reads `window` at import time and posts on publish, so stub the
// browser bits before the module graph loads.
const posted = [];
globalThis.window = { location: { origin: 'https://example.test', pathname: '/arrival/' } };
globalThis.fetch = async (url, options) => {
  posted.push({ url, payload: JSON.parse(options.body) });
  if (globalThis.__relayThrows) throw new Error('offline');
  // __oldWorker: the Worker predates the guest route and answers 401.
  if (globalThis.__oldWorker && String(url).includes('workers.dev')) return { ok: false, status: 401 };
  const ok = globalThis.__relayOk !== false;
  return { ok, status: ok ? 200 : 500 };
};

const { sendSignIn, SIGNIN_TYPE } = await import('../src/arrival/signin.js');

test.beforeEach(() => {
  posted.length = 0;
  delete globalThis.__relayOk;
  delete globalThis.__relayThrows;
  delete globalThis.__oldWorker;
});

test('a room sign-in goes to the Worker guest route and arrival Worker with the suite and the time', async () => {
  const at = new Date('2026-12-05T07:07:00Z');
  assert.equal(await sendSignIn(6, at), true);

  assert.equal(posted.length, 2);
  const relay = posted.find((p) => p.url === 'https://roomsync-whatsapp.royscompany.workers.dev/guest/request');
  assert.ok(relay, 'sent to roomsync-whatsapp guest route');
  assert.equal(relay.payload.type, SIGNIN_TYPE);
  assert.equal(relay.payload.roomId, 6);
  assert.equal(typeof relay.payload.roomId, 'number');
  assert.equal(relay.payload.signedInAt, at.getTime());

  const durable = posted.find((p) => p.url === 'https://oyo-90631-arrival.royscompany.workers.dev/signin');
  assert.ok(durable, 'stored on oyo-90631-arrival /signin');
  assert.equal(durable.payload.room, 6);
  assert.equal(durable.payload.signedInAt, at.getTime());
});

test('junk suite values are not published at all', async () => {
  for (const value of [null, undefined, '', ' ', 'abc', '0', '0106', '104.5', '1206']) {
    assert.equal(await sendSignIn(value), false, `expected ${JSON.stringify(value)} to be refused`);
  }
  assert.equal(posted.length, 0);
});

test('a relay that rejects or fails reports false, so the page cannot claim a sign-in', async () => {
  globalThis.__relayOk = false;
  assert.equal(await sendSignIn(12), false);

  globalThis.__relayThrows = true;
  assert.equal(await sendSignIn(12), false);
});

test('with a Worker that predates the guest route, the sign-in falls back to the old channel', async () => {
  globalThis.__oldWorker = true;
  const at = new Date('2026-12-05T08:00:00Z');
  assert.equal(await sendSignIn(7, at), true);
  const relayed = posted.find((p) => p.url.startsWith('https://ntfy.sh/'));
  assert.ok(relayed, 'sent over the old channel');
  assert.equal(relayed.payload.type, SIGNIN_TYPE);
  assert.equal(relayed.payload.roomId, 7);
});
