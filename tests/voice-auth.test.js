import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
    verifyTwilioSignature, signCallToken, verifyCallToken, CALL_TOKEN_TTL_MS
} from '../voice-worker/src/twilioAuth.js';

const TOKEN = 'twilio-auth-token';
const URL_ = 'https://roomsync-voice-agent.example.workers.dev/voice/answer';

function twilioRequest(params, { token = TOKEN, url = URL_, tamper } = {}) {
    let data = url;
    Object.keys(params).sort().forEach((k) => { data += k + params[k]; });
    const signature = createHmac('sha1', token).update(data).digest('base64');
    const body = new URLSearchParams(tamper ? { ...params, ...tamper } : params).toString();
    return new Request(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'X-Twilio-Signature': signature },
        body
    });
}

test('a request Twilio signed is accepted', async () => {
    const req = twilioRequest({ CallSid: 'CA123', From: '+15551234567' });
    assert.equal(await verifyTwilioSignature(req, TOKEN, URL_), true);
});

test('forged, tampered, unsigned or unconfigured requests are refused', async () => {
    assert.equal(await verifyTwilioSignature(twilioRequest({ CallSid: 'CA1' }, { token: 'wrong' }), TOKEN, URL_), false);
    assert.equal(await verifyTwilioSignature(twilioRequest({ CallSid: 'CA1' }, { tamper: { CallSid: 'CA2' } }), TOKEN, URL_), false);
    const unsigned = new Request(URL_, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'CallSid=CA1' });
    assert.equal(await verifyTwilioSignature(unsigned, TOKEN, URL_), false);
    assert.equal(await verifyTwilioSignature(twilioRequest({ CallSid: 'CA1' }), '', URL_), false);
    assert.equal(await verifyTwilioSignature(twilioRequest({ CallSid: 'CA1' }), undefined, URL_), false);
});

test('a stream token works until it expires, and only with the right secret', async () => {
    const now = Date.now();
    const token = await signCallToken(TOKEN, now + CALL_TOKEN_TTL_MS);
    assert.equal(await verifyCallToken(token, TOKEN, now + 1000), true);
    assert.equal(await verifyCallToken(token, TOKEN, now + CALL_TOKEN_TTL_MS + 1), false, 'expired');
    assert.equal(await verifyCallToken(token, 'other-secret', now), false, 'wrong secret');
});

test('missing, malformed, forged or over-long stream tokens are refused', async () => {
    const now = Date.now();
    const token = await signCallToken(TOKEN, now + CALL_TOKEN_TTL_MS);
    const [exp, nonce, sig] = token.split('.');
    const flipped = sig.slice(0, -1) + (sig.endsWith('0') ? '1' : '0');
    for (const bad of [null, undefined, '', 'abc', `${exp}.${nonce}`, `${Number(exp) - 1}.${nonce}.${sig}`, `${exp}.${nonce}.${flipped}`]) {
        assert.equal(await verifyCallToken(bad, TOKEN, now), false, `expected ${bad} refused`);
    }
    assert.equal(await verifyCallToken(token, '', now), false, 'no secret configured');
    assert.equal(await verifyCallToken(token, undefined, now), false, 'no secret configured');
    const longLived = await signCallToken(TOKEN, now + 10 * CALL_TOKEN_TTL_MS);
    assert.equal(await verifyCallToken(longLived, TOKEN, now), false, 'lifetime longer than any issued token');
});
