import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeHandymanNumber, buildHandymanMessage, buildHandymanWhatsAppUrl, buildHandymanSmsUrl } from '../src/services/handymanService.js';

const room = { id: 101, type: '1BR Queen Suite', floor: 1, notes: 'Existing note' };

test('validates international numbers and removes formatting', () => {
    assert.equal(normalizeHandymanNumber('+1 (555) 123-4567'), '15551234567');
    for (const invalid of ['', '5551234567', '+01234567', '+123', '+1 555 ext 1234']) {
        assert.equal(normalizeHandymanNumber(invalid), null);
    }
});

test('creates an addressed WhatsApp link with safely encoded room and issue details', () => {
    const url = new URL(buildHandymanWhatsAppUrl('15551234567', room, 'AC & TV / power?'));
    assert.equal(url.origin, 'https://wa.me');
    assert.equal(url.pathname, '/15551234567');
    assert.equal(url.searchParams.get('text'), '[URGENT REPAIR] 3101 Sage Rd\nRoom: 101 (1BR Queen Suite, Floor 1)\nIssue: AC & TV / power?\nPlease report to Front Desk upon arrival.');
});

test('uses the edited issue and does not resurrect cleared room notes', () => {
    assert.match(buildHandymanMessage(room, 'New issue'), /Issue: New issue/);
    assert.match(buildHandymanMessage(room, ' '), /Issue: Maintenance issue reported/);
    assert.doesNotMatch(buildHandymanMessage(room, ''), /Existing note/);
});

test('addresses SMS to the handyman and encodes the same message', () => {
    const url = new URL(buildHandymanSmsUrl('15551234567', room, 'AC & power?'));
    assert.equal(url.protocol, 'sms:');
    assert.equal(url.pathname, '+15551234567');
    assert.equal(url.searchParams.get('body'), buildHandymanMessage(room, 'AC & power?'));
});
