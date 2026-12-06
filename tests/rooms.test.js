import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    INVENTORY_STORAGE_KEY, LEGACY_ROOMS_STORAGE_KEY, readInventory, parseRoomListText
} from '../src/constants/inventory.js';

test('excludes cached demo and legacy inventory while retaining verified imports', () => {
    const room = { id: 9, floor: 1, type: 'Suite', status: 'occupied', notes: 'Confirmed by front desk' };
    const cache = new Map([
        [INVENTORY_STORAGE_KEY, JSON.stringify({ source: 'model', rooms: [room] })],
        [LEGACY_ROOMS_STORAGE_KEY, JSON.stringify([room])]
    ]);
    globalThis.localStorage = { getItem: key => cache.get(key) ?? null };
    try {
        assert.deepEqual(readInventory().rooms, []);
        cache.set(INVENTORY_STORAGE_KEY, JSON.stringify({ source: 'imported', rooms: [room] }));
        assert.equal(readInventory().rooms[0].notes, room.notes);
        assert.equal(readInventory().rooms[0].status, 'occupied');
    } finally {
        delete globalThis.localStorage;
    }
});

test('room import requires an actual status', () => {
    assert.match(parseRoomListText('suite,floor,type,status\n9,1,Suite,').errors[0], /current status/);
    assert.equal(parseRoomListText('suite,floor,type,status\n9,1,Suite,occupied').rooms[0].status, 'occupied');
});
