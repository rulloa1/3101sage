import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createInitialRooms, MODEL_ROOM_GROUPS } from '../src/constants/initialRooms.js';
import { isRoomArray, isStaleModel } from '../src/constants/inventory.js';

test('working model is suites 1–30 in the desk order 9–16, 1–8, 17–30', () => {
    const rooms = createInitialRooms();
    const expected = [...range(9, 16), ...range(1, 8), ...range(17, 30)];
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

function range(a, b) {
    return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}
