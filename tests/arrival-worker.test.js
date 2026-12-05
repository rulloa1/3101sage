// Pins the exact request the arrival Worker sends to Meta, because the page can
// only claim "we've got it" if this payload is right, and a Cloud API template
// change fails silently from the guest's side.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import worker, { templateParam } from '../arrival-worker/src/index.js';

const ARRIVED_AT = '2026-12-05T07:07:00Z'; // 1:07 AM in Houston
const ALERT_TEXT = 'Guest at the front door of OYO 90631 (3101 Sage Rd), arrived 1:07 AM.';

const ENV = {
    WHATSAPP_ACCESS_TOKEN: 'meta-token',
    WHATSAPP_PHONE_NUMBER_ID: '1234567890'
};

/** The exact payload each after-hours number should receive. */
function templateBody(to, text = ALERT_TEXT) {
    return {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
            name: 'arrival_alert',
            language: { code: 'en_US' },
            components: [{ type: 'body', parameters: [{ type: 'text', text }] }]
        }
    };
}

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

// Every tap gets its own IP unless a test wants to repeat one: the Worker's
// throttle state lives as long as the module does, so sharing a header across
// tests would make them order-dependent.
let ipCounter = 0;

function tap(env = ENV, body = { arrivedAt: ARRIVED_AT }, ip = `test-ip-${++ipCounter}`) {
    return worker.fetch(
        new Request('https://worker.example/alert', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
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

    // Both bodies, pinned in full: a template (never free-form text), one body
    // parameter, and the alert line the worker computed for Houston.
    assert.deepEqual(calls[0].body, templateBody('18328340203'));
    assert.deepEqual(calls[1].body, templateBody('17134460395'));
});

test('an alert with no arrivedAt still reads as an arrival at the door', async (t) => {
    const { calls, restore } = stubFetch();
    t.after(restore);

    const res = await tap(ENV, {});
    assert.equal(res.status, 200);

    const sent = calls[0].body.template.components[0].parameters[0].text;
    assert.match(sent, /^Guest at the front door of OYO 90631 \(3101 Sage Rd\), arrived .+\.$/);
});

// The alert wording is one clean line by construction, so nothing can reach the
// flattening through /alert. It exists to survive a wording change, so test it
// where it lives rather than pretending the endpoint exercises it.
test('template parameters are flattened and capped', () => {
    assert.equal(
        templateParam('Guest at the door,\n\narrived\t1:07 AM.'),
        'Guest at the door, arrived 1:07 AM.'
    );
    assert.equal(templateParam('   padded    value   '), 'padded value');
    assert.equal(templateParam('x'.repeat(2000)).length, 900);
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

// A printed QR code is an open invitation: anyone who scans it can tap again.
// That has to be caught with no KV namespace configured.
test('a second tap from the same IP inside a minute does not ring the phones again', async (t) => {
    const { calls, restore } = stubFetch();
    t.after(restore);
    const ip = '203.0.113.42';

    const first = await tap(ENV, { arrivedAt: ARRIVED_AT }, ip);
    assert.equal(first.status, 200);
    assert.equal(calls.length, 2, 'the first tap alerts both numbers');

    const second = await tap(ENV, { arrivedAt: ARRIVED_AT }, ip);
    assert.equal(second.status, 429);
    assert.deepEqual(await second.json(), { ok: false, reason: 'throttled' });
    assert.equal(calls.length, 2, 'the throttled tap must not reach Meta');
});

test('the throttle is per IP, so another phone at the door still gets through', async (t) => {
    const { calls, restore } = stubFetch();
    t.after(restore);

    assert.equal((await tap(ENV, { arrivedAt: ARRIVED_AT }, '203.0.113.7')).status, 200);
    assert.equal((await tap(ENV, { arrivedAt: ARRIVED_AT }, '203.0.113.8')).status, 200);
    assert.equal(calls.length, 4, 'two numbers, two phones');
});

// A room card's code opens the same page with ?room=106, so the alert has to
// say which suite instead of pretending the guest is at the shared door.
test('a room number puts the suite in both messages', async (t) => {
    const { calls, restore } = stubFetch();
    t.after(restore);

    const res = await tap(ENV, { arrivedAt: ARRIVED_AT, room: 106 });
    assert.equal(res.status, 200);

    assert.equal(calls.length, 2);
    assert.deepEqual(
        calls[0].body,
        templateBody('18328340203', 'Guest in suite 106, arrived 1:07 AM.')
    );
    assert.deepEqual(
        calls[1].body,
        templateBody('17134460395', 'Guest in suite 106, arrived 1:07 AM.'),
        'security gets the same suite, not the front door'
    );
});

test('a room value that is not a suite number is ignored, not echoed', async (t) => {
    const { calls, restore } = stubFetch();
    t.after(restore);

    for (const junk of ['abc', '1234', '10.5', '', null, {}, '0x1f', '  ']) {
        const res = await tap(ENV, { arrivedAt: ARRIVED_AT, room: junk });
        assert.equal(res.status, 200, `room=${JSON.stringify(junk)}`);
    }

    assert.equal(calls.length, 16, 'two numbers per tap');
    for (const call of calls) {
        assert.equal(
            call.body.template.components[0].parameters[0].text,
            ALERT_TEXT,
            'front-door wording stands'
        );
        assert.doesNotMatch(JSON.stringify(call.body), /suite|abc|1234|10\.5|0x1f/);
    }
});

test('a bound ALERT_KV throttles too, before any send', async (t) => {
    const { calls, restore } = stubFetch();
    t.after(restore);

    const res = await tap(
        { ...ENV, ALERT_KV: { get: async () => '1', put: async () => {} } },
        { arrivedAt: ARRIVED_AT },
        '203.0.113.9'
    );
    assert.equal(res.status, 429);
    assert.equal(calls.length, 0);
});
