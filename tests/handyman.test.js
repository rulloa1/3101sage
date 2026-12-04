import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeHandymanNumber, buildHandymanMessage, buildHandymanWhatsAppUrl } from '../src/services/handymanService.js';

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

test('uses the room note or a clear fallback if no issue is entered', () => {
    assert.match(buildHandymanMessage(room, ' '), /Issue: Existing note/);
    assert.match(buildHandymanMessage({ ...room, notes: '' }, ''), /Issue: Urgent maintenance issue reported/);
});
