import { test } from 'node:test';
import assert from 'node:assert/strict';
import { transferGuest, validateTransfer, normaliseTransfers } from '../src/services/transferService.js';
import { folioTotals, getFolio, emptyLedger } from '../src/services/folioService.js';
import { mergeLedger } from '../src/services/mergeService.js';

const rooms = [
    { id: 12, floor: 2, wing: 'Rooms 9–16', type: 'Suite', status: 'occupied', notes: '', cleaningStartedAt: null },
    { id: 204, floor: 2, wing: 'OYO 200s', type: 'Standard Room', status: 'clean', notes: '', cleaningStartedAt: null },
    { id: 205, floor: 2, wing: 'OYO 200s', type: 'Standard Room', status: 'dirty', notes: '', cleaningStartedAt: null }
];

function ledgerWith(balanceRoom, charge, paid) {
    const ledger = emptyLedger();
    ledger.folios[String(balanceRoom)] = {
        guest: 'Ana Ruiz',
        charges: [{ id: 'c1', label: 'Rent', amount: charge, note: '', at: 1 }],
        payments: [{ id: 'p1', method: 'cash', amount: paid, note: '', envelope: 'E-12-01', source: null, at: 2 }]
    };
    return ledger;
}

test('moving a guest from a Sage suite to an OYO room carries the balance and records the move', () => {
    const reservations = [{ id: 'r1', roomId: 12, guestName: 'Ana Ruiz', status: 'checked-in', transfers: [] }];
    const out = transferGuest({
        rooms, reservations, ledger: ledgerWith(12, 300, 100),
        fromId: 12, toId: 204, reason: 'maintenance', note: 'AC out', now: 1000
    });
    assert.equal(out.error, undefined);
    assert.equal(out.rooms.find(r => r.id === 12).status, 'dirty');
    assert.equal(out.rooms.find(r => r.id === 204).status, 'occupied');

    assert.equal(out.reservations[0].roomId, 204);
    assert.deepEqual(out.reservations[0].transfers, [{
        from: 12, to: 204, fromProperty: 'sage', toProperty: 'oyo',
        reason: 'maintenance', note: 'AC out', balance: 200, at: 1000
    }]);

    assert.equal(folioTotals(getFolio(out.ledger, 12)).balance, 0);
    assert.equal(folioTotals(getFolio(out.ledger, 204)).balance, 200);
    assert.equal(getFolio(out.ledger, 204).guest, 'Ana Ruiz');
    // Cash taken stays where it was filed.
    assert.equal(folioTotals(getFolio(out.ledger, 12)).cash, 100);
    assert.equal(folioTotals(getFolio(out.ledger, 204)).cash, 0);
});

test('the move survives a merge with an older copy of the ledger from another device', () => {
    const before = ledgerWith(12, 300, 100);
    const out = transferGuest({ rooms, reservations: [], ledger: before, fromId: 12, toId: 204, reason: 'guest-request', now: 5 });
    const merged = mergeLedger(out.ledger, before);
    assert.equal(folioTotals(getFolio(merged, 12)).balance, 0);
    assert.equal(folioTotals(getFolio(merged, 204)).balance, 200);
});

test('a move needs an occupied source, a clean target and a reason', () => {
    assert.match(validateTransfer({ rooms, fromId: 204, toId: 12, reason: 'other' }), /not occupied/);
    assert.match(validateTransfer({ rooms, fromId: 12, toId: 205, reason: 'other' }), /not clean/);
    assert.match(validateTransfer({ rooms, fromId: 12, toId: 12, reason: 'other' }), /different room/);
    assert.match(validateTransfer({ rooms, fromId: 12, toId: 204, reason: '' }), /reason/);
    assert.equal(validateTransfer({ rooms, fromId: 12, toId: 204, reason: 'upgrade' }), null);
});

test('stored transfer records are cleaned on load', () => {
    assert.deepEqual(normaliseTransfers('x'), []);
    const [t] = normaliseTransfers([{ from: '12', to: '204', fromProperty: 'sage', toProperty: 'oyo', reason: 'bogus', note: 5, balance: '10.555', at: 9 }]);
    assert.equal(t.reason, 'other');
    assert.equal(t.note, '');
    assert.equal(t.from, 12);
});
