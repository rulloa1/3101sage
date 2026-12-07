import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hotReport, nightsInMonth, HOT_TOTAL_RATE } from '../src/services/taxService.js';
import { openTicket, openOrDispatchForRoom, resolveTicket, ticketStats, isOverdue } from '../src/services/maintenanceService.js';
import { cashDropRows, cardDayRows, recordDeposit } from '../src/services/depositService.js';
import { availabilityGrid, isDirectSource, nightsBetween } from '../src/services/reservationService.js';

test('Houston HOT totals 17%', () => {
    assert.equal(Math.round(HOT_TOTAL_RATE * 100), 17);
});

test('counts only the nights that fall inside the month', () => {
    assert.equal(nightsInMonth('2026-11-29', '2026-12-03', '2026-12'), 2);
    assert.equal(nightsInMonth('2026-11-29', '2026-12-03', '2026-11'), 2);
    assert.equal(nightsInMonth('2026-12-30', '2027-01-02', '2026-12'), 2);
    assert.equal(nightsInMonth('2026-10-01', '2026-10-05', '2026-12'), 0);
});

test('HOT report taxes short stays and exempts 30+ night stays', () => {
    const report = hotReport([
        { id: 'a', guestName: 'A', roomId: 1, source: 'direct', checkIn: '2026-12-01', checkOut: '2026-12-04', rate: 100, status: 'checked-out' },
        { id: 'b', guestName: 'B', roomId: 2, source: 'booking', checkIn: '2026-12-01', checkOut: '2027-01-05', rate: 50, status: 'checked-in' },
        { id: 'c', guestName: 'C', roomId: 3, source: 'direct', checkIn: '2026-12-01', checkOut: '2026-12-04', rate: 100, status: 'cancelled' }
    ], '2026-12');
    assert.equal(report.rows.length, 2);
    assert.equal(report.gross, 300 + 31 * 50);
    assert.equal(report.exemptRevenue, 31 * 50);
    assert.equal(report.taxable, 300);
    assert.equal(report.totalTax, 51);
    assert.equal(report.taxes.find(t => t.key === 'city').amount, 21);
});

test('maintenance tickets time response and fix, without duplicates per room', () => {
    const t0 = Date.UTC(2026, 11, 1, 10);
    let list = openTicket([], { roomId: 5, issue: 'AC', priority: 'urgent' }, t0);
    list = openOrDispatchForRoom(list, { roomId: 5, issue: 'AC', channel: 'whatsapp' }, t0 + 15 * 60000);
    assert.equal(list.length, 1);
    assert.equal(list[0].dispatchChannel, 'whatsapp');
    assert.equal(isOverdue(list[0], t0 + 5 * 3600000), true);
    list = resolveTicket(list, list[0].id, { resolution: 'Recharged', cost: 120 }, t0 + 2 * 3600000);
    const stats = ticketStats(list, t0 + 3 * 3600000);
    assert.deepEqual([stats.open, stats.avgResponseMin, stats.avgFixHours, stats.cost], [0, 15, 2, 120]);
    // A new problem in the same room after the fix opens a new ticket.
    list = openOrDispatchForRoom(list, { roomId: 5, issue: 'Leak', channel: 'sms' }, t0 + 4 * 3600000);
    assert.equal(list.length, 2);
});

test('reconciles cash drops and card days against deposits', () => {
    const at = new Date(2026, 11, 2, 12).getTime();
    const ledger = {
        envelopes: [
            { id: 'E-1', amount: 200, droppedAt: at, dropId: 'D1' },
            { id: 'E-2', amount: 95, droppedAt: at, dropId: 'D1' },
            { id: 'E-3', amount: 40, droppedAt: null, dropId: null }
        ],
        folios: { 1: { payments: [{ method: 'card', amount: 150, at }, { method: 'cash', amount: 200, at }] } }
    };
    let deposits = { cash: {}, card: {} };
    deposits = recordDeposit(deposits, 'cash', 'D1', { amount: 290, ref: 'slip 1' });
    deposits = recordDeposit(deposits, 'card', '2026-12-02', { amount: 150 });
    const [drop] = cashDropRows(ledger, deposits);
    assert.deepEqual([drop.expected, drop.deposited, drop.variance], [295, 290, -5]);
    const [day] = cardDayRows(ledger, deposits);
    assert.deepEqual([day.day, day.expected, day.variance], ['2026-12-02', 150, 0]);
});

test('availability grid shows holds, open counts and overbooking', () => {
    const rooms = [{ id: 1, status: 'clean' }, { id: 2, status: 'maintenance' }];
    const list = [
        { id: 'a', roomId: 1, checkIn: '2026-12-10', checkOut: '2026-12-12', status: 'upcoming', source: 'expedia' },
        { id: 'b', roomId: null, checkIn: '2026-12-11', checkOut: '2026-12-12', status: 'upcoming', source: 'phone' }
    ];
    const grid = availabilityGrid(list, rooms, '2026-12-10', 3);
    assert.deepEqual(grid.dates, ['2026-12-10', '2026-12-11', '2026-12-12']);
    assert.equal(grid.rows[0].nights[0].id, 'a');
    assert.deepEqual(grid.free, [0, -1, 1]);
    assert.equal(isDirectSource('phone'), true);
    assert.equal(isDirectSource('expedia'), false);
    assert.equal(nightsBetween('2026-12-10', '2026-12-12'), 2);
});
