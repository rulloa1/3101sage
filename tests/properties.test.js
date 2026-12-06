import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    createOyoGarageRooms,
    addMissingRooms,
    propertyOf,
    countByProperty
} from '../src/constants/properties.js';
import { isRoomArray } from '../src/constants/inventory.js';

test('the garage has 50 OYO rooms numbered 101–110 through 501–510', () => {
    const rooms = createOyoGarageRooms();
    assert.equal(rooms.length, 50);
    assert.deepEqual(rooms.slice(0, 2).map(r => r.id), [101, 102]);
    assert.equal(rooms.at(-1).id, 510);
    assert.deepEqual([...new Set(rooms.map(r => r.floor))], [1, 2, 3, 4, 5]);
    assert.equal(rooms.find(r => r.id === 305).wing, 'OYO 300s');
    assert.ok(rooms.every(r => propertyOf(r) === 'oyo'));
    assert.ok(isRoomArray(rooms), 'passes the inventory validator');
});

test('room numbers under 100 are the Sage Rd suites', () => {
    assert.equal(propertyOf({ id: 1 }), 'sage');
    assert.equal(propertyOf({ id: 32 }), 'sage');
    assert.equal(propertyOf({ id: 101 }), 'oyo');
});

test('adding the garage rooms keeps the Sage suites, their order and statuses', () => {
    const sage = [
        { id: 9, floor: 1, wing: 'Rooms 9–16', type: 'Suite', status: 'occupied', notes: 'guest', cleaningStartedAt: null },
        { id: 1, floor: 1, wing: 'Rooms 1–8', type: 'Suite', status: 'dirty', notes: '', cleaningStartedAt: null }
    ];
    const first = addMissingRooms(sage, createOyoGarageRooms());
    assert.equal(first.added, 50);
    assert.deepEqual(first.rooms.slice(0, 2), sage);
    assert.deepEqual(countByProperty(first.rooms), { sage: 2, oyo: 50 });

    const again = addMissingRooms(first.rooms, createOyoGarageRooms());
    assert.equal(again.added, 0, 'running it twice adds nothing');
    assert.equal(again.rooms.length, 52);
});
