import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    mergeRooms, mergeInventory, applyLocalRoomChanges, shouldApplyRoomUpdate,
    mergeLedger, mergeCheckoutLog
} from '../src/services/mergeService.js';
import { emptyLedger, recordCharge, recordPayment, dropEnvelopes, folioTotals, getFolio } from '../src/services/folioService.js';

const room = (id, status, updatedAt) => ({ id, floor: 1, wing: '', type: 'Suite', status, notes: '', cleaningStartedAt: null, updatedAt });

test('a stale device cannot roll back a newer room change', () => {
    const fresh = [room(1, 'clean', 200), room(2, 'occupied', 200)];
    const stale = [room(1, 'dirty', 100), room(2, 'occupied', 100)];
    assert.equal(mergeRooms(fresh, stale), fresh, 'nothing newer, keep local object');
    const merged = mergeRooms(stale, fresh);
    assert.equal(merged.find(r => r.id === 1).status, 'clean');
});

test('different rooms changed on two devices both survive', () => {
    const a = [room(1, 'clean', 300), room(2, 'dirty', 100)];
    const b = [room(1, 'dirty', 100), room(2, 'cleaning', 300)];
    const ab = mergeRooms(a, b);
    const ba = mergeRooms(b, a);
    assert.deepEqual(ab.map(r => r.status), ['clean', 'cleaning']);
    assert.deepEqual(ba.map(r => r.status), ['clean', 'cleaning']);
});

test('rooms with no stamp lose to stamped ones, and a room only one side has is added', () => {
    const merged = mergeRooms([room(1, 'dirty')], [room(1, 'clean', 5), room(9, 'clean', 5)]);
    assert.deepEqual(merged.map(r => [r.id, r.status]), [[1, 'clean'], [9, 'clean']]);
});

test('an import or reset (newer generation) replaces the list; an older one is ignored', () => {
    const local = { source: 'model', generation: 0, rooms: [room(1, 'dirty', 900)] };
    const imported = mergeInventory(local, [room(7, 'clean', 0)], { source: 'imported', importedAt: 1000 });
    assert.deepEqual(imported.rooms.map(r => r.id), [7]);
    assert.equal(imported.source, 'imported');
    assert.equal(mergeInventory(imported, [room(1, 'clean', 5000)], { source: 'model', generation: 0 }), imported);
});

test('only rooms this device changed get a new stamp', () => {
    const before = [room(1, 'dirty', 10), room(2, 'dirty', 10)];
    const after = [before[0], { ...before[1], status: 'clean' }];
    const stamped = applyLocalRoomChanges(before, before, after, 99);
    assert.equal(stamped[0], before[0]);
    assert.equal(stamped[1].updatedAt, 99);
});

test('an edit made from a screen that missed a sync does not roll back other rooms', () => {
    const rendered = [room(1, 'dirty', 10), room(2, 'dirty', 10)];
    // another device cleaned room 1 after this screen was drawn
    const latest = [room(1, 'clean', 50), rendered[1]];
    // this device now marks room 2 as cleaning, starting from the old screen
    const edited = rendered.map(r => (r.id === 2 ? { ...r, status: 'cleaning' } : r));
    const result = applyLocalRoomChanges(latest, rendered, edited, 60);
    assert.deepEqual(result.map(r => [r.id, r.status]), [[1, 'clean'], [2, 'cleaning']]);
});

test('a newly added room is appended', () => {
    const base = [room(1, 'clean', 1)];
    const next = [...base, room(31, 'clean')];
    assert.deepEqual(applyLocalRoomChanges(base, base, next, 5).map(r => r.id), [1, 31]);
});

test('an out-of-date single-room update is ignored', () => {
    assert.equal(shouldApplyRoomUpdate(room(1, 'clean', 200), { updatedAt: 100 }), false);
    assert.equal(shouldApplyRoomUpdate(room(1, 'clean', 200), { updatedAt: 300 }), true);
    assert.equal(shouldApplyRoomUpdate(room(1, 'clean', 200), {}), true, 'older builds send no stamp');
});

test('cash taken on two devices at the same time is all kept, and the envelope adds up', () => {
    const base = recordPayment(recordCharge(emptyLedger(), 11, { label: 'Week', amount: 500 }), 11, { method: 'cash', amount: 100 });
    const deskA = recordPayment(base, 11, { method: 'cash', amount: 50 });
    const deskB = recordPayment(base, 11, { method: 'cash', amount: 20 });
    for (const merged of [mergeLedger(deskA, deskB), mergeLedger(deskB, deskA)]) {
        const totals = folioTotals(getFolio(merged, 11));
        assert.equal(totals.paid, 170);
        assert.equal(totals.balance, 330);
        const open = merged.envelopes.filter(e => !e.droppedAt);
        assert.equal(open.length, 1);
        assert.equal(open[0].amount, 170);
    }
});

test('a drawer drop on one device survives a merge with a device that has not seen it', () => {
    const base = recordPayment(emptyLedger(), 11, { method: 'cash', amount: 80 });
    const dropped = dropEnvelopes(base).ledger;
    const merged = mergeLedger(base, dropped);
    assert.ok(merged.envelopes.every(e => e.droppedAt));
    assert.ok(mergeLedger(dropped, base).envelopes.every(e => e.droppedAt));
});

test('merging a ledger with itself changes nothing', () => {
    const l = recordPayment(recordCharge(emptyLedger(), 3, { label: 'Night', amount: 90, guest: 'A' }), 3, { method: 'card', amount: 90 });
    assert.deepEqual(mergeLedger(l, l), l);
});

test('checkout log: entries from both devices kept, a clear removes older entries everywhere', () => {
    const a = [{ id: 'CO_1', timestamp: 100 }, { id: 'CO_2', timestamp: 200 }];
    const b = [{ id: 'CO_1', timestamp: 100 }, { id: 'CO_3', timestamp: 300 }];
    assert.deepEqual(mergeCheckoutLog(a, 0, b, 0).log.map(e => e.id), ['CO_1', 'CO_2', 'CO_3']);
    const cleared = mergeCheckoutLog(a, 0, [], 250);
    assert.deepEqual(cleared.log.map(e => e.id), []);
    assert.equal(cleared.clearedAt, 250);
    assert.deepEqual(mergeCheckoutLog(b, 0, [], 250).log.map(e => e.id), ['CO_3']);
});
