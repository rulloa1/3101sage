import test from 'node:test';
import assert from 'node:assert/strict';

// syncService reads `window` at import time and posts on publish, so stub the
// browser bits before the module graph loads.
const posted = [];
globalThis.window = { location: { origin: 'https://example.test', pathname: '/arrival/' } };
globalThis.fetch = async (url, options) => {
  posted.push({ url, payload: JSON.parse(options.body) });
  if (globalThis.__relayThrows) throw new Error('offline');
  return { ok: globalThis.__relayOk !== false };
};

const { sendSignIn, SIGNIN_TYPE } = await import('../src/arrival/signin.js');

test.beforeEach(() => {
  posted.length = 0;
  delete globalThis.__relayOk;
  delete globalThis.__relayThrows;
});

test('a room sign-in publishes the suite and the time it happened', async () => {
  const at = new Date('2026-12-05T07:07:00Z');
  assert.equal(await sendSignIn(6, at), true);

  assert.equal(posted.length, 1);
  const { payload, url } = posted[0];
  assert.equal(url, 'https://ntfy.sh/roomsync_3101_sage_operations_v2');
  assert.equal(payload.type, SIGNIN_TYPE);
  assert.equal(payload.roomId, 6);
  assert.equal(typeof payload.roomId, 'number');
  assert.equal(payload.signedInAt, at.getTime());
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
