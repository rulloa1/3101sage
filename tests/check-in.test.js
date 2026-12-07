import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quoteStay, checkInChecklist, walkInReservationFields, idLastFour, checkOutDate } from '../src/services/checkInService.js';
import { validateReservation, createReservation, checkInReservation } from '../src/services/reservationService.js';

test('a short stay adds the 17% hotel tax', () => {
    const q = quoteStay({ nights: 3, rate: 132 });
    assert.equal(q.roomTotal, 396);
    assert.equal(q.tax, 67.32);
    assert.equal(q.total, 463.32);
    assert.equal(q.dueAtDesk, 463.32);
    assert.equal(q.taxExempt, false);
});

test('a 30-night stay is exempt from the hotel tax', () => {
    const q = quoteStay({ nights: 30, rate: 50 });
    assert.equal(q.tax, 0);
    assert.equal(q.taxExempt, true);
    assert.equal(q.total, 1500);
});

test('a stay prepaid on a booking site has nothing due at the desk', () => {
    const q = quoteStay({ nights: 1, rate: 100, payment: 'prepaid' });
    assert.equal(q.total, 117);
    assert.equal(q.dueAtDesk, 0);
});

test('bad nights and rates fall back to safe values', () => {
    const q = quoteStay({ nights: 'abc', rate: -20 });
    assert.equal(q.nights, 1);
    assert.equal(q.rate, 0);
    assert.equal(q.total, 0);
});

test('only the last four characters of an ID are ever kept', () => {
    assert.equal(idLastFour('12345678'), '5678');
    assert.equal(idLastFour('a1-b2 c3d4'), 'C3D4');
    assert.equal(idLastFour(''), '');
});

test('check-out date counts nights from today', () => {
    assert.equal(checkOutDate(2, new Date(2026, 11, 30)), '2027-01-01');
    assert.equal(checkOutDate(0, new Date(2026, 11, 6)), '2026-12-07');
});

test('quick check-in needs a ready suite and a guest name', () => {
    assert.equal(checkInChecklist({ room: { status: 'dirty' }, guestName: 'Ana Ruiz' }).ready, false);
    assert.equal(checkInChecklist({ room: { status: 'clean' }, guestName: ' ' }).ready, false);
    assert.equal(checkInChecklist({ room: { status: 'clean' }, guestName: 'Ana Ruiz' }).ready, true);
});

test('full verification also needs ID, age, deposit and house rules', () => {
    const base = { room: { status: 'clean' }, guestName: 'Ana Ruiz', full: true, idType: 'tx-dl', idLast4: '1234', idMatches: true, ageConfirmed: true, depositHeld: true, rulesAcknowledged: true };
    assert.equal(checkInChecklist(base).ready, true);
    for (const key of ['idMatches', 'ageConfirmed', 'depositHeld', 'rulesAcknowledged']) {
        assert.equal(checkInChecklist({ ...base, [key]: false }).ready, false, key);
    }
    assert.equal(checkInChecklist({ ...base, idLast4: '12' }).ready, false);
});

test('a walk-in becomes a valid reservation that can be checked in', () => {
    const rooms = [{ id: 9, status: 'clean' }];
    const fields = walkInReservationFields({
        room: rooms[0], guestName: '  Ana Ruiz ', phone: '713-555-0100', nights: 2, rate: 132,
        payment: 'cash', full: true, idType: 'passport', idLast4: 'X99887766', ageConfirmed: true, deposit: 50, keycards: 2
    }, new Date(2026, 11, 6));
    assert.equal(fields.guestName, 'Ana Ruiz');
    assert.equal(fields.checkIn, '2026-12-06');
    assert.equal(fields.checkOut, '2026-12-08');
    assert.equal(fields.source, 'walk-in');
    assert.match(fields.notes, /Passport ••7766/);
    assert.doesNotMatch(fields.notes, /99887766/, 'the full ID number is never stored');
    assert.equal(validateReservation([], fields, rooms), null);

    const created = createReservation([], fields);
    const checkedIn = checkInReservation(created, created[0].id);
    assert.equal(checkedIn[0].status, 'checked-in');
});

test('Sage stay plans price a fixed number of nights; monthly is tax-exempt', async () => {
    const { quoteStay, walkInReservationFields } = await import('../src/services/checkInService.js');
    const weekly = quoteStay({ nights: 1, rate: 70, plan: 'weekly' });
    assert.equal(weekly.nights, 7);
    assert.equal(weekly.roomTotal, 410);
    assert.equal(weekly.tax, 69.7);
    assert.equal(weekly.total, 479.7);
    assert.equal(weekly.planLabel, 'Weekly');

    const biweekly = quoteStay({ nights: 3, rate: 70, plan: 'biweekly' });
    assert.equal(biweekly.nights, 14);
    assert.equal(biweekly.roomTotal, 775);

    const monthly = quoteStay({ nights: 1, rate: 70, plan: 'monthly' });
    assert.equal(monthly.nights, 30);
    assert.equal(monthly.taxExempt, true);
    assert.equal(monthly.total, 1450);

    const nightly = quoteStay({ nights: 2, rate: 70, plan: 'nightly' });
    assert.equal(nightly.plan, null);
    assert.equal(nightly.roomTotal, 140);

    const fields = walkInReservationFields({ room: { id: 9 }, guestName: 'Ana', nights: 30, rate: monthly.rate, plan: 'monthly' }, new Date(2026, 11, 6));
    assert.equal(fields.checkOut, '2027-01-05');
    assert.match(fields.notes, /^Plan: Monthly \$1450/);
});
