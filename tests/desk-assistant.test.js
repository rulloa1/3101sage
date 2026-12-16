import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    answerFaq,
    buildNightAudit,
    containsCardNumber,
    emptyRegistration,
    fillRegistrationStep,
    firstNumber,
    houseRulesScript,
    nextRegistrationStep,
    nightAuditHtml,
    nightAuditText,
    parseDeskCommand,
    parseIdType,
    parsePayment,
    parseStay,
    parseVehicle,
    pickReadySuite,
    promptFor,
    registrationCardHtml,
    registrationSummary,
    REGISTRATION_STEPS
} from '../src/services/deskAssistantService.js';
import { walkInReservationFields } from '../src/services/checkInService.js';
import { transcribeWithWorker } from '../src/services/speechService.js';
import worker from '../worker/src/index.js';

const PROPERTY = {
    name: 'Test Hotel',
    shortName: 'Test',
    address: '3101 Sage Rd',
    city: 'Houston, TX 77056',
    checkIn: '3:00 PM',
    checkOut: '11:00 AM',
    wifi: 'Sage_Guest_Free',
    deskPhone: '+1 (832) 834-0203'
};

const ROOMS = [
    { id: 3, status: 'dirty', type: 'Suite' },
    { id: 5, status: 'clean', type: 'Suite' },
    { id: 7, status: 'clean', type: 'Suite' },
    { id: 101, status: 'clean', type: 'Standard Room' },
    { id: 102, status: 'occupied', type: 'Standard Room' }
];

const DAY = new Date(2026, 11, 12, 21, 0);

// Runs a whole registration the way a desk agent would say it.
function register(answers, rooms = ROOMS, reservations = []) {
    let draft = emptyRegistration();
    const replies = [];
    for (const answer of answers) {
        const step = nextRegistrationStep(draft);
        const suggested = pickReadySuite(rooms, reservations, {}, DAY);
        const result = fillRegistrationStep(draft, step, answer, { rooms, reservations, suggestedRoomId: suggested && suggested.id });
        replies.push(result.reply);
        draft = result.draft;
    }
    return { draft, replies };
}

test('card numbers are spotted and never kept', () => {
    assert.equal(containsCardNumber('4111 1111 1111 1111'), true);
    assert.equal(containsCardNumber('card 4111-1111-1111-1111 exp 12/29'), true);
    assert.equal(containsCardNumber('call 832 834 0203'), false);
    assert.equal(containsCardNumber('1234 5678 9012 3456'), false); // fails the Luhn check
    const result = fillRegistrationStep(emptyRegistration(), 'payment', 'card 4111 1111 1111 1111');
    assert.equal(result.ok, false);
    assert.equal(result.refused, 'card');
    assert.equal(JSON.stringify(result.draft).includes('4111'), false);
    assert.equal(parseDeskCommand('4111111111111111').type, 'refused');
});

test('a full spoken registration fills every step in order', () => {
    const { draft } = register([
        'maria lopez',
        'seven one three five five five one two one two',
        'three nights',
        "texas driver's license",
        'the last four are 7 2 1 4',
        'yes',
        'ABC 1234 grey honda',
        'cash',
        'yes',
        'yes'
    ]);
    assert.equal(draft.guestName, 'Maria Lopez');
    assert.equal(draft.phone, '(713) 555-1212');
    assert.equal(draft.nights, 3);
    assert.equal(draft.idType, 'tx-dl');
    assert.equal(draft.idLast4, '7214');
    assert.equal(draft.vehiclePlate, 'ABC1234');
    assert.equal(draft.vehicleDesc, 'Grey Honda');
    assert.equal(draft.payment, 'cash');
    assert.equal(draft.roomId, 5);
    assert.equal(draft.rate, 70);
    assert.equal(nextRegistrationStep(draft), null);

    const summary = registrationSummary(draft, ROOMS);
    assert.equal(summary.checklist.ready, true);
    assert.equal(summary.quote.roomTotal, 210);
    assert.equal(summary.quote.tax, 35.7);
    assert.equal(summary.details.vehicleNote, 'Car: ABC1234 Grey Honda');

    const fields = walkInReservationFields(summary.details, DAY);
    assert.match(fields.notes, /Car: ABC1234 Grey Honda/);
    assert.match(fields.notes, /ID: Texas driver's license ••7214/);
});

test('only the last 4 of an ID are kept, even if more is read out', () => {
    const result = fillRegistrationStep(emptyRegistration(), 'idLast4', 'D 1 2 3 4 5 6 7 8');
    assert.equal(result.draft.idLast4, '5678');
    assert.match(result.reply, /kept only the last 4/);
    assert.equal(fillRegistrationStep(emptyRegistration(), 'idLast4', '12').ok, false);
});

test('a guest who is not 21 or does not match the ID stops the check-in', () => {
    const result = fillRegistrationStep(emptyRegistration(), 'idCheck', 'no');
    assert.equal(result.ok, false);
    assert.equal(result.draft.ageConfirmed, false);
});

test('stay lengths and plans are understood in English and Spanish', () => {
    assert.deepEqual(parseStay('a week'), { plan: 'weekly', nights: 7 });
    assert.deepEqual(parseStay('two weeks'), { plan: 'biweekly', nights: 14 });
    assert.deepEqual(parseStay('monthly'), { plan: 'monthly', nights: 30 });
    assert.deepEqual(parseStay('tres noches'), { plan: null, nights: 3 });
    assert.equal(parseStay('hmm'), null);
    assert.equal(firstNumber('five'), 5);
});

test('a monthly stay drops the hotel tax', () => {
    const { draft } = register(['jo kim', 'skip', 'monthly', 'passport', '9 9 8 8', 'yes', 'no car', 'card', '7', 'yes']);
    assert.equal(draft.roomId, 7);
    assert.equal(draft.noVehicle, true);
    const summary = registrationSummary(draft, ROOMS);
    assert.equal(summary.quote.taxExempt, true);
    assert.equal(summary.quote.total, 1450);
});

test('a suite that is not inspected and ready is refused', () => {
    const draft = { ...emptyRegistration(), guestName: 'A B' };
    const result = fillRegistrationStep(draft, 'suite', 'suite 3', { rooms: ROOMS });
    assert.equal(result.ok, false);
    assert.equal(result.draft.roomId, null);
});

test('ID type, payment and vehicle wording', () => {
    assert.equal(parseIdType('state ID'), 'state-id');
    assert.equal(parseIdType('pasaporte'), 'passport');
    assert.equal(parsePayment('they paid on expedia'), 'prepaid');
    assert.equal(parsePayment('efectivo'), 'cash');
    assert.deepEqual(parseVehicle('plate KJT 4821 black camry'), { noVehicle: false, plate: 'KJT4821', desc: 'Black Camry' });
    assert.deepEqual(parseVehicle('sin carro'), { noVehicle: true, plate: '', desc: '' });
    assert.equal(parseVehicle('a red one'), null);
});

test('the suggested suite skips rooms already promised to someone', () => {
    const reservations = [{ roomId: 5, status: 'upcoming', checkIn: '2026-12-12', checkOut: '2026-12-14' }];
    assert.equal(pickReadySuite(ROOMS, reservations, {}, DAY).id, 7);
    assert.equal(pickReadySuite(ROOMS, [], { property: 'oyo' }, DAY).id, 101);
    assert.equal(pickReadySuite([], [], {}, DAY), null);
});

test('desk commands become intents', () => {
    assert.deepEqual(parseDeskCommand('check in Maria Lopez for 3 nights'), { type: 'register', guestName: 'Maria Lopez', stay: { plan: null, nights: 3 } });
    assert.equal(parseDeskCommand('walk-in').type, 'register');
    assert.deepEqual(parseDeskCommand('suite 12 needs towels'), { type: 'request', roomId: 12, label: 'towels' });
    assert.equal(parseDeskCommand('room 14 AC not working').type, 'repair');
    assert.deepEqual(parseDeskCommand('room 9 is clean'), { type: 'status', roomId: 9, status: 'clean' });
    assert.equal(parseDeskCommand('night audit').type, 'audit');
    assert.equal(parseDeskCommand('who checks out today?').type, 'departures');
    assert.equal(parseDeskCommand('any arrivals tonight').type, 'arrivals');
    assert.equal(parseDeskCommand('which suites are ready').type, 'ready');
    assert.deepEqual(parseDeskCommand('what time is check-out?'), { type: 'faq', topic: 'checkout' });
    assert.deepEqual(parseDeskCommand('what is the wi-fi'), { type: 'faq', topic: 'wifi' });
    assert.equal(parseDeskCommand('la habitacion 4 necesita toallas').type, 'request');
    assert.equal(parseDeskCommand('how do I calm down an angry guest').type, 'unknown');
});

test('guest answers come from the app, and the Wi-Fi password is never read out', () => {
    assert.equal(answerFaq('checkout', 'en', PROPERTY), 'Check-out is at 11:00 AM.');
    assert.match(answerFaq('phone', 'en', PROPERTY), /\(832\) 834-0203/);
    assert.match(answerFaq('wifi', 'en', PROPERTY), /printed on the keycard slip/);
    assert.match(answerFaq('rates', 'es', PROPERTY), /\$70/);
    assert.match(houseRulesScript('en', PROPERTY), /11:00 AM/);
    assert.match(promptFor('rules', 'en', PROPERTY), /11:00 AM/);
    REGISTRATION_STEPS.forEach(step => assert.ok(promptFor(step, 'es', PROPERTY).length > 5));
});

test('the night audit lists what the next shift must act on, worst first', () => {
    const audit = buildNightAudit({
        rooms: ROOMS,
        reservations: [
            { guestName: 'No Show', roomId: 5, status: 'upcoming', checkIn: '2026-12-12', checkOut: '2026-12-13' },
            { guestName: 'Late Out', roomId: 102, status: 'checked-in', checkIn: '2026-12-09', checkOut: '2026-12-11' }
        ],
        guestRequests: [{ roomId: 7, label: 'Towels', requestTimestamp: DAY.getTime() - 90 * 60000, resolvedAt: null }],
        tickets: [{ roomId: 3, issue: 'AC not cooling', priority: 'normal', resolvedAt: null }],
        ledgerTotalsSummary: { cashInDrawer: 140, openEnvelopes: 2 },
        folioBalances: [{ roomId: 102, balance: 82.5 }]
    }, DAY);
    assert.equal(audit.counts.total, 5);
    assert.equal(audit.counts.occupied, 1);
    assert.equal(audit.items[0].severity, 'high');
    const text = nightAuditText(audit, PROPERTY);
    assert.match(text, /No Show was due today/);
    assert.match(text, /due out 2026-12-11/);
    assert.match(text, /Towels open 2 h/);
    assert.match(text, /\$140\.00 cash in the drawer in 2 envelopes/);
    assert.match(text, /Suite 102 owes \$82\.50/);
    assert.match(nightAuditHtml(audit, PROPERTY), /Night audit/);
    assert.match(nightAuditText(buildNightAudit({ rooms: [] }, DAY), PROPERTY), /Clean handover/);
});

test('the registration card escapes text and shows only the ID ending', () => {
    const draft = { ...emptyRegistration(), guestName: '<b>Eve</b>', nights: 2, idType: 'passport', idLast4: '1234', idMatches: true, ageConfirmed: true, payment: 'card', roomId: 5, rate: 70, noVehicle: true, rulesAcknowledged: true, phoneSkipped: true };
    const html = registrationCardHtml(draft, registrationSummary(draft, ROOMS), PROPERTY, DAY);
    assert.match(html, /&lt;b&gt;Eve&lt;\/b&gt;/);
    assert.match(html, /Passport ending 1234/);
    assert.match(html, /Guest signature/);
    assert.match(html, /2026-12-14/);
});

test('recorded audio is sent to the Worker with the staff key', async () => {
    let seen;
    const fakeFetch = async (url, init) => {
        seen = { url, init };
        return new Response(JSON.stringify({ text: ' room 5 is clean ' }), { status: 200 });
    };
    const text = await transcribeWithWorker(new Blob([new Uint8Array([1, 2, 3])], { type: 'audio/webm' }), 'es', { fetchImpl: fakeFetch, base: 'https://w.example', key: 'k1' });
    assert.equal(text, 'room 5 is clean');
    assert.equal(seen.url, 'https://w.example/assistant/transcribe?lang=es');
    assert.equal(seen.init.headers.Authorization, 'Bearer k1');
    await assert.rejects(() => transcribeWithWorker(new Blob([]), 'en', { fetchImpl: fakeFetch, key: '' }), /staff key/);
});

function workerEnv(ai) {
    const store = new Map();
    return {
        STAFF_API_KEY: 'staff-key',
        ALLOWED_ORIGINS: 'https://oyo.theroyeffect.com',
        WHATSAPP_KV: { get: async (k) => store.get(k) ?? null, put: async (k, v) => { store.set(k, v); } },
        ...(ai ? { AI: ai } : {})
    };
}

function postAudio(env, bytes, key = 'staff-key', path = '/assistant/transcribe?lang=es') {
    return worker.fetch(new Request(`https://bridge.example${path}`, {
        method: 'POST',
        headers: { 'Content-Type': 'audio/webm', ...(key ? { Authorization: `Bearer ${key}` } : {}) },
        body: bytes
    }), env, { waitUntil() {} });
}

test('the transcribe route needs the staff key', async () => {
    const res = await postAudio(workerEnv({ run: async () => ({ text: 'x' }) }), new Uint8Array([1]), null);
    assert.equal(res.status, 401);
});

test('the transcribe route runs Whisper and returns only the text', async () => {
    let seen;
    const env = workerEnv({ run: async (model, input) => { seen = { model, input }; return { text: ' suite 4 needs towels ', segments: [] }; } });
    const res = await postAudio(env, new Uint8Array([104, 105]));
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { text: 'suite 4 needs towels' });
    assert.equal(seen.model, '@cf/openai/whisper-large-v3-turbo');
    assert.equal(seen.input.audio, 'aGk=');
    assert.equal(seen.input.language, 'es');
});

test('the transcribe route refuses empty audio and reports a busy AI', async () => {
    assert.equal((await postAudio(workerEnv({ run: async () => ({}) }), new Uint8Array([]))).status, 400);
    assert.equal((await postAudio(workerEnv(null), new Uint8Array([1]))).status, 503);
    const busy = await postAudio(workerEnv({ run: async () => { throw new Error('quota'); } }), new Uint8Array([1]));
    assert.equal(busy.status, 502);
});
