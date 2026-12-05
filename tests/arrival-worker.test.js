// Pins the exact request the arrival Worker sends to Meta, because the page can
// only claim "we've got it" if this payload is right, and a Cloud API template
// change fails silently from the guest's side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker from '../arrival-worker/src/index.js';

const ARRIVED_AT = '2026-12-05T07:07:00Z'; // 1:07 AM in Houston
const ALERT_TEXT = 'Guest at the front door of Galleria Parc, arrived 1:07 AM.';

const ENV = {
    WHATSAPP_ACCESS_TOKEN: 'meta-token',
    WHATSAPP_PHONE_NUMBER_ID: '1234567890'
};

function stubFetch(reply = () => new Response('{"messages":[{"id":"wamid.TEST"}]}', { status: 200 })) {
    const calls = [];
    const original = globalThis.fetch;
    globalThis.fetch = async (url, init = {}) => {
        calls.push({
            url: String(url),
            method: init.method,
            auth: init.headers?.Authorization,
            contentType: init.headers?.['Content-Type'],
            body: JSON.parse(init.body)
        });
        return reply();
    };
    return {
        calls,
        restore: () => {
            globalThis.fetch = original;
        }
    };
}

function tap(env = ENV, body = { arrivedAt: ARRIVED_AT }) {
    return worker.fetch(
        new Request('https://worker.example/alert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        }),
        env
    );
}

test('one template message per after-hours number, in the documented shape', async (t) => {
    const { calls, restore } = stubFetch();
    t.after(restore);

    const res = await tap();
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { ok: true, delivered: 2, whatsapp: 2, telegram: 0 });

    assert.equal(calls.length, 2, 'the desk and Tony each get one message');
    assert.deepEqual(
        calls.map((call) => call.url),
        [
            'https://graph.facebook.com/v25.0/1234567890/messages',
            'https://graph.facebook.com/v25.0/1234567890/messages'
        ]
    );

    for (const call of calls) {
        assert.equal(call.method, 'POST');
        assert.equal(call.auth, 'Bearer meta-token');
        assert.equal(call.contentType, 'application/json');
    }

    // The whole body, pinned: a template (never free-form text), one body
    // parameter, and the alert line the worker computed for Houston.
    assert.deepEqual(calls[0].body, {
        messaging_product: 'whatsapp',
        to: '18328340203',
        type: 'template',
        template: {
            name: 'arrival_alert',
            language: { code: 'en_US' },
            components: [{ type: 'body', parameters: [{ type: 'text', text: ALERT_TEXT }] }]
        }
    });
    assert.equal(calls[1].body.to, '17134460395');
    assert.equal(calls[1].body.template.components[0].body?.parameters, undefined, 'no stray `body` key');
    assert.equal(
        calls[1].body.template.components[0].parameters[0].text,
        ALERT_TEXT,
        'both numbers get the same wording'
    );
});

test('an alert with no arrivedAt still sends a one-line, parameter-safe body', async (t) => {
    const { calls, restore } = stubFetch();
    t.after(restore);

    const res = await tap(ENV, {});
    assert.equal(res.status, 200);

    const sent = calls[0].body.template.components[0].parameters[0].text;
    assert.match(sent, /^Guest at the front door of Galleria Parc, arrived .+\.$/);
    assert.doesNotMatch(sent, /[\n\t]/, 'template parameters reject line breaks');
    assert.doesNotMatch(sent, / {4,}/, 'template parameters reject runs of four spaces');
});

test('GRAPH_VERSION, template name/language and recipients are all overridable', async (t) => {
    const { calls, restore } = stubFetch();
    t.after(restore);

    const res = await tap({
        ...ENV,
        GRAPH_VERSION: 'v24.0',
        WHATSAPP_TEMPLATE_NAME: 'arrival_alert_v2',
        WHATSAPP_TEMPLATE_LANG: 'es_MX',
        ALERT_WHATSAPP_NUMBERS: '+1 (832) 834-0203'
    });
    assert.equal(res.status, 200);

    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, 'https://graph.facebook.com/v24.0/1234567890/messages');
    assert.equal(calls[0].body.to, '18328340203', 'digits only, whatever formatting was configured');
    assert.equal(calls[0].body.template.name, 'arrival_alert_v2');
    assert.equal(calls[0].body.template.language.code, 'es_MX');
});

test('a template Meta refuses is a 502, and the reason is logged for wrangler tail', async (t) => {
    const { calls, restore } = stubFetch(
        () =>
            new Response('{"error":{"message":"Template name does not exist","code":132001}}', {
                status: 400
            })
    );
    t.after(restore);

    const logged = [];
    const originalError = console.error;
    console.error = (...args) => logged.push(args.join(' '));
    t.after(() => {
        console.error = originalError;
    });

    const res = await tap();
    assert.equal(res.status, 502);
    assert.deepEqual(await res.json(), { ok: false, reason: 'delivery_failed' });
    assert.equal(calls.length, 2, 'it tried, rather than failing before the request');
    assert.match(logged.join('\n'), /132001/, 'Meta’s code should reach the Worker log');
});

test('with no credentials it answers 503 and never calls Meta', async (t) => {
    const { calls, restore } = stubFetch();
    t.after(restore);

    const res = await tap({});
    assert.equal(res.status, 503);
    assert.deepEqual(await res.json(), { ok: false, reason: 'not_configured' });
    assert.equal(calls.length, 0);
});
