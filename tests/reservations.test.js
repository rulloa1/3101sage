import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateReservation, checkOutReservation, createReservation } from '../src/services/reservationService.js';

const rooms = [{ id: 101 }, { id: 102 }];
const booking = { id: 'one', roomId: 101, guestName: 'Guest', checkIn: '2026-12-10', checkOut: '2026-12-12', status: 'upcoming' };
const fields = { ...booking };

test('rejects invalid, same-day, and reversed dates', () => {
    for (const dates of [
        { checkIn: '2026-02-30', checkOut: '2026-03-02' },
        { checkIn: '2026-12-10', checkOut: '2026-12-10' },
        { checkIn: '2026-12-12', checkOut: '2026-12-10' },
        { checkIn: '', checkOut: '2026-12-10' }
    ]) assert.equal(validateReservation([], { ...fields, ...dates }, rooms), 'resInvalidDates');
});

test('blocks overlapping active reservations but permits adjacent stays and unassigned rooms', () => {
    assert.equal(validateReservation([booking], { ...fields, id: 'new' }, rooms), 'resRoomConflict');
    assert.equal(validateReservation([booking], { ...fields, checkIn: '2026-12-12', checkOut: '2026-12-14' }, rooms), null);
    assert.equal(validateReservation([booking], { ...fields, roomId: null }, rooms), null);
    assert.equal(validateReservation([{ ...booking, status: 'cancelled' }], fields, rooms), null);
    assert.equal(validateReservation([{ ...booking, status: 'checked-out' }], fields, rooms), null);
    assert.equal(validateReservation([booking], fields, rooms, booking), null);
});

test('validates room inventory and prevents changing an in-house room', () => {
    assert.equal(validateReservation([], { ...fields, roomId: 999 }, rooms), 'resInvalidRoom');
    assert.equal(validateReservation([], { ...fields, roomId: 102 }, rooms, { ...booking, status: 'checked-in' }), 'resInHouseRoomLocked');
});

test('unassigned bookings remain unassigned when created', () => {
    assert.equal(createReservation([], { ...fields, roomId: null })[0].roomId, null);
});

test('checkout only transitions a checked-in reservation', () => {
    assert.equal(checkOutReservation([booking], 'one')[0].status, 'upcoming');
    assert.equal(checkOutReservation([{ ...booking, status: 'checked-in' }], 'one')[0].status, 'checked-out');
});
