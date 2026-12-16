import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planTurnovers } from '../src/services/turnoverPlanService.js';
import { dayCloseExceptions, dayCloseSummary } from '../src/services/dayCloseService.js';
import { issueCategory, roomHealth } from '../src/services/roomHealthService.js';

const TODAY = '2026-12-12';
const room = (id, status, extra = {}) => ({ id, floor: 1, wing: 'W', type: 'Suite', status, notes: '', cleaningStartedAt: null, ...extra });
const res = (id, fields) => ({ id, roomId: null, guestName: 'G', checkIn: TODAY, checkOut: '2026-12-13', status: 'upcoming', waitingForKeyAt: null, ...fields });

// ---- Clean next -------------------------------------------------------------

test('a guest waiting for a key outranks a booked arrival, which outranks an empty dirty suite', () => {
    const rooms = [room(1, 'dirty'), room(2, 'dirty'), room(3, 'dirty')];
    const reservations = [
        res('a', { roomId: 3 }),
        res('b', { roomId: 2, waitingForKeyAt: 1 })
    ];
    const plan = planTurnovers({ rooms, reservations, today: TODAY });
    assert.deepEqual(plan.queue.map(item => item.room.id), [2, 3, 1]);
    assert.ok(plan.queue[0].reasons.includes('guest-waiting'));
    assert.ok(plan.queue[1].reasons.includes('arrival-today'));
});

test('only dirty suites are queued; suites being cleaned are counted separately', () => {
    const rooms = [room(1, 'dirty'), room(2, 'cleaning'), room(3, 'clean'), room(4, 'occupied'), room(5, 'maintenance'), room(6, 'dnd')];
    const plan = planTurnovers({ rooms, reservations: [], today: TODAY });
    assert.deepEqual(plan.queue.map(item => item.room.id), [1]);
    assert.equal(plan.inProgress, 1);
    assert.equal(plan.ready, 1);
});

test('unassigned arrivals beyond the free clean suites pull that many dirty suites forward', () => {
    const rooms = [room(1, 'clean'), room(2, 'dirty'), room(3, 'dirty'), room(4, 'dirty')];
    const reservations = [res('a', {}), res('b', {}), res('c', {})];
    const plan = planTurnovers({ rooms, reservations, today: TODAY });
    assert.equal(plan.short, 2);
    const covering = plan.queue.filter(item => item.reasons.includes('needed-for-arrivals'));
    assert.equal(covering.length, 2);
    assert.deepEqual(plan.queue.slice(0, 2).map(i => i.room.id), covering.map(i => i.room.id));
});

test('a clean suite held for its own arrival does not count as free for walk-ins', () => {
    const rooms = [room(1, 'clean'), room(2, 'dirty')];
    const reservations = [res('a', { roomId: 1 }), res('b', {})];
    const plan = planTurnovers({ rooms, reservations, today: TODAY });
    assert.equal(plan.short, 1);
    assert.ok(plan.queue[0].reasons.includes('needed-for-arrivals'));
});

test('notes raise early check-ins and VIPs and push late checkouts back', () => {
    const rooms = [
        room(1, 'dirty', { notes: 'Late checkout 1 PM' }),
        room(2, 'dirty'),
        room(3, 'dirty', { notes: 'VIP guest' }),
        room(4, 'dirty', { notes: 'Early check-in 10 AM' })
    ];
    const plan = planTurnovers({ rooms, reservations: [], today: TODAY });
    assert.deepEqual(plan.queue.map(item => item.room.id), [4, 3, 2, 1]);
});

test('ties keep suites in walking order: wing, floor, then number', () => {
    const rooms = [room(12, 'dirty', { wing: 'B' }), room(3, 'dirty', { wing: 'A', floor: 2 }), room(1, 'dirty', { wing: 'A', floor: 1 })];
    const plan = planTurnovers({ rooms, reservations: [], today: TODAY });
    assert.deepEqual(plan.queue.map(item => item.room.id), [1, 3, 12]);
});

test('cancelled and past bookings do not affect the plan', () => {
    const rooms = [room(1, 'dirty'), room(2, 'dirty')];
    const reservations = [res('a', { roomId: 2, status: 'cancelled' }), res('b', { roomId: 2, checkIn: '2026-12-20', checkOut: '2026-12-22' })];
    const plan = planTurnovers({ rooms, reservations, today: TODAY });
    assert.deepEqual(plan.queue.map(i => i.room.id), [1, 2]);
    assert.equal(plan.short, 0);
});

test('a booking arriving tomorrow gives a small lift', () => {
    const rooms = [room(1, 'dirty'), room(2, 'dirty')];
    const reservations = [res('a', { roomId: 2, checkIn: '2026-12-13', checkOut: '2026-12-15' })];
    const plan = planTurnovers({ rooms, reservations, today: TODAY });
    assert.deepEqual(plan.queue.map(i => i.room.id), [2, 1]);
    assert.ok(plan.queue[0].reasons.includes('arrival-tomorrow'));
});

// ---- Close the day ----------------------------------------------------------

const at = (hour, minute = 0) => new Date(2026, 11, 12, hour, minute).getTime();

test('a clean night returns no exceptions', () => {
    const out = dayCloseExceptions({ rooms: [room(1, 'clean')], reservations: [], ledger: null, tickets: [], today: TODAY, now: at(23) });
    assert.deepEqual(out, []);
});

test('flags no-shows, overstays and late departures', () => {
    const reservations = [
        res('noshow', { checkIn: '2026-12-11', checkOut: '2026-12-13' }),
        res('pending', { checkIn: TODAY }),
        res('overstay', { roomId: 1, status: 'checked-in', checkIn: '2026-12-09', checkOut: '2026-12-11' }),
        res('late', { roomId: 2, status: 'checked-in', checkIn: '2026-12-10', checkOut: TODAY })
    ];
    const rooms = [room(1, 'occupied'), room(2, 'occupied')];
    const kinds = dayCloseExceptions({ rooms, reservations, tickets: [], today: TODAY, now: at(19) }).map(e => `${e.kind}:${e.reservationId}`);
    assert.ok(kinds.includes('no-show:noshow'));
    assert.ok(kinds.includes('arrival-pending:pending'));
    assert.ok(kinds.includes('overstay:overstay'));
    assert.ok(kinds.includes('late-departure:late'));
});

test('arrivals and departures due today are not flagged before their time', () => {
    const reservations = [
        res('pending', { checkIn: TODAY }),
        res('late', { roomId: 2, status: 'checked-in', checkIn: '2026-12-10', checkOut: TODAY })
    ];
    const out = dayCloseExceptions({ rooms: [room(2, 'occupied')], reservations, tickets: [], today: TODAY, now: at(9) });
    assert.deepEqual(out, []);
});

test('a checked-in guest in a suite the board shows empty is a high-priority mismatch', () => {
    const reservations = [res('in', { roomId: 5, status: 'checked-in', checkOut: '2026-12-14' })];
    const out = dayCloseExceptions({ rooms: [room(5, 'dirty')], reservations, tickets: [], today: TODAY, now: at(20) });
    assert.equal(out.length, 1);
    assert.equal(out[0].kind, 'board-shows-empty');
    assert.equal(out[0].severity, 'high');
    assert.equal(out[0].roomId, 5);
});

test('occupied suites with no booking on file are one grouped line', () => {
    const rooms = [room(1, 'occupied'), room(2, 'occupied'), room(3, 'occupied')];
    const reservations = [res('in', { roomId: 3, status: 'checked-in', checkOut: '2026-12-14' })];
    const out = dayCloseExceptions({ rooms, reservations, tickets: [], today: TODAY, now: at(20) });
    assert.equal(out.length, 1);
    assert.equal(out[0].kind, 'occupied-no-booking');
    assert.deepEqual(out[0].roomIds, [1, 2]);
    assert.equal(out[0].count, 2);
});

test('money left on an empty suite, undropped cash, long cleans and overdue repairs are flagged', () => {
    const ledger = {
        folios: { 4: { guest: '', charges: [{ amount: 120 }], payments: [{ amount: 70, method: 'cash' }] } },
        envelopes: [{ amount: 70, droppedAt: null }]
    };
    const rooms = [room(4, 'dirty'), room(6, 'cleaning', { cleaningStartedAt: at(20) - 2 * 3600000 })];
    const tickets = [{ id: 't', roomId: 6, issue: 'AC', priority: 'urgent', openedAt: at(8), dispatchedAt: null, resolvedAt: null }];
    const out = dayCloseExceptions({ rooms, reservations: [], ledger, tickets, today: TODAY, now: at(20) });
    const byKind = Object.fromEntries(out.map(e => [e.kind, e]));
    assert.equal(byKind['balance-on-empty-suite'].amount, 50);
    assert.equal(byKind['cash-not-dropped'].amount, 70);
    assert.equal(byKind['long-clean'].roomId, 6);
    assert.equal(byKind['overdue-repair'].roomId, 6);
    // High-priority items lead the list.
    const severities = out.map(e => e.severity);
    assert.deepEqual(severities, [...severities].sort((a, b) => (a === 'high' ? 0 : 1) - (b === 'high' ? 0 : 1)));
});

test('the summary is plain text with no guest names', () => {
    const reservations = [res('noshow', { guestName: 'Jane Private', checkIn: '2026-12-11', checkOut: '2026-12-13', roomId: 8 })];
    const out = dayCloseExceptions({ rooms: [room(8, 'clean')], reservations, tickets: [], today: TODAY, now: at(22) });
    const text = dayCloseSummary(out, { today: TODAY });
    assert.match(text, /2026-12-12/);
    assert.match(text, /1 to check/);
    assert.doesNotMatch(text, /Jane/);
    assert.match(dayCloseSummary([], { today: TODAY }), /All clear/);
});

// ---- Room health ------------------------------------------------------------

test('sorts repair descriptions into plain categories', () => {
    assert.equal(issueCategory('AC leak reported'), 'ac');
    assert.equal(issueCategory('A/C not cooling'), 'ac');
    assert.equal(issueCategory('Toilet clogged'), 'plumbing');
    assert.equal(issueCategory('Keycard lock dead'), 'lock');
    assert.equal(issueCategory('Fridge not cold'), 'appliance');
    assert.equal(issueCategory('Roaches in kitchen'), 'pests');
    assert.equal(issueCategory('TV remote missing'), 'tv');
    assert.equal(issueCategory('Hallway light out'), 'electrical');
    assert.equal(issueCategory('Paint scuffed'), 'other');
});

test('flags a suite whose same problem came back inside the window', () => {
    const day = 86400000;
    const now = Date.UTC(2026, 11, 12);
    const tickets = [
        { id: '1', roomId: 7, issue: 'AC leak', openedAt: now - 60 * day, resolvedAt: now - 59 * day, cost: 150 },
        { id: '2', roomId: 7, issue: 'A/C not cooling', openedAt: now - 20 * day, resolvedAt: now - 19 * day, cost: 90 },
        { id: '3', roomId: 7, issue: 'Toilet running', openedAt: now - 5 * day, resolvedAt: null, cost: 0 },
        { id: '4', roomId: 9, issue: 'AC filter', openedAt: now - 10 * day, resolvedAt: now - 10 * day + 3600000, cost: 20 },
        { id: '5', roomId: 9, issue: 'AC filter', openedAt: now - 200 * day, resolvedAt: now - 199 * day, cost: 20 },
        { id: '6', roomId: null, issue: 'Pool pump', openedAt: now - 3 * day, resolvedAt: null, cost: 0 }
    ];
    const health = roomHealth(tickets, { now, days: 90 });
    assert.equal(health.rooms[0].roomId, 7);
    assert.deepEqual(health.rooms[0].repeats, ['ac']);
    assert.equal(health.rooms[0].count, 3);
    assert.equal(health.rooms[0].cost, 240);
    assert.equal(health.rooms[0].open, 1);
    const nine = health.rooms.find(r => r.roomId === 9);
    assert.deepEqual(nine.repeats, [], 'a repair outside the window does not count as a repeat');
    assert.equal(health.flagged, 1);
    assert.equal(health.totalCost, 260);
    assert.equal(health.topCategory, 'ac');
    assert.ok(!health.rooms.some(r => r.roomId == null), 'common-area tickets are not a suite');
});

test('no tickets means a quiet report', () => {
    const health = roomHealth([], { now: Date.now() });
    assert.deepEqual(health.rooms, []);
    assert.equal(health.flagged, 0);
    assert.equal(health.topCategory, null);
});
