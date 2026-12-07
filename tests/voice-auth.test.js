import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import {
    verifyTwilioSignature, issueStreamToken, verifyStreamToken, STREAM_TOKEN_TTL_MS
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
});

test('a stream token works until it expires, and only with the right secret', async () => {
    const now = 1_800_000_000_000;
    const token = await issueStreamToken(TOKEN, now);
    assert.equal(await verifyStreamToken(TOKEN, token, now + 1000), true);
    assert.equal(await verifyStreamToken(TOKEN, token, now + STREAM_TOKEN_TTL_MS + 1), false, 'expired');
    assert.equal(await verifyStreamToken('other-secret', token, now), false, 'wrong secret');
});

test('missing, malformed or forged stream tokens are refused', async () => {
    const now = 1_800_000_000_000;
    const token = await issueStreamToken(TOKEN, now);
    const [exp, sig] = token.split('.');
    for (const bad of [undefined, '', 'abc', `${exp}`, `${Number(exp) + 60000}.${sig}`, `${exp}.${sig.slice(0, -1)}A`]) {
        assert.equal(await verifyStreamToken(TOKEN, bad, now), false, `expected ${bad} refused`);
    }
    assert.equal(await verifyStreamToken('', token, now), false, 'no secret configured');
    // A token minted with a far-future expiry is refused even if signed.
    const far = await issueStreamToken(TOKEN, now + 10 * STREAM_TOKEN_TTL_MS);
    assert.equal(await verifyStreamToken(TOKEN, far, now), false);
});
