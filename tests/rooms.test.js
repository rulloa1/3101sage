import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialRooms, MODEL_ROOM_GROUPS } from '../src/constants/initialRooms.js';
import { isRoomArray, isStaleModel, upgradeModel } from '../src/constants/inventory.js';

test('working model is suites 1–32 in the desk order 9–16, 1–8, 17–32', () => {
    const rooms = createInitialRooms();
    const expected = [...range(9, 16), ...range(1, 8), ...range(17, 32)];
    assert.deepEqual(rooms.map(r => r.id), expected);
    assert.ok(isRoomArray(rooms));
    for (const room of rooms) {
        const group = MODEL_ROOM_GROUPS.find(g => room.id >= g.from && room.id <= g.to);
        assert.equal(room.wing, group.label);
    }
});

test('a saved model with the old invented numbers is replaced, an imported list is kept', () => {
    const old = { source: 'model', rooms: [{ id: 101 }, { id: 102 }] };
    assert.equal(isStaleModel(old), true);
    assert.equal(isStaleModel({ source: 'model', rooms: createInitialRooms() }), false);
    assert.equal(isStaleModel({ source: 'imported', rooms: [{ id: 101 }] }), false);
});

test('a saved 1–30 model gains suites 31 and 32 and new labels, keeping its statuses', () => {
    const saved = {
        source: 'model',
        rooms: createInitialRooms().filter(r => r.id <= 30).map(r => ({
            ...r, wing: r.id >= 17 ? 'Rooms 17–30' : r.wing, status: r.id === 5 ? 'maintenance' : r.status
        }))
    };
    const upgraded = upgradeModel(saved);
    assert.equal(upgraded.rooms.length, 32);
    assert.equal(upgraded.rooms.find(r => r.id === 5).status, 'maintenance');
    assert.equal(upgraded.rooms.find(r => r.id === 20).wing, 'Rooms 17–32');
    assert.deepEqual(upgraded.rooms.slice(-2).map(r => r.id), [31, 32]);
    const imported = { source: 'imported', rooms: saved.rooms };
    assert.equal(upgradeModel(imported), imported);
});

function range(a, b) {
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}
