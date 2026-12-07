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

test('room template lists all 82 rooms with real floors, wings and a guest column', async () => {
    const { buildRoomListTemplate, parseRoomListText } = await import('../src/constants/inventory.js');
    const template = buildRoomListTemplate();
    const lines = template.split('\n');

    assert.equal(lines[0], 'suite,floor,wing,type,status,guest,notes');
    assert.equal(lines.length, 83);

    const parsed = parseRoomListText(template);
    assert.deepEqual(parsed.errors, []);
    assert.equal(parsed.rooms.length, 82);
    const garageIds = [];
    for (let floor = 1; floor <= 5; floor += 1) {
        for (let unit = 1; unit <= 10; unit += 1) garageIds.push(floor * 100 + unit);
    }
    assert.deepEqual(
        parsed.rooms.map(room => room.id),
        [...Array.from({ length: 32 }, (_, i) => i + 1), ...garageIds]
    );
    assert.ok(parsed.rooms.every(room => room.status === 'dirty' && room.guestName === ''));
    assert.deepEqual(parsed.rooms.find(room => room.id === 101), {
        id: 101, floor: 1, wing: 'OYO 100s', type: 'Standard Room', status: 'dirty', guestName: '', notes: '', cleaningStartedAt: null
    });
});

test('importing keeps the status, timer, guest and notes a room already has', async () => {
    const { mergeImportedRooms } = await import('../src/constants/inventory.js');
    const started = 1_700_000_000_000;
    const existing = [
        { id: 11, floor: 1, wing: 'Rooms 9–16', type: '2-Queen Suite', status: 'occupied', guestName: 'Ana Ruiz', notes: 'Late checkout', cleaningStartedAt: null, signedInAt: started, updatedAt: 5 },
        { id: 101, floor: 1, wing: 'OYO 100s', type: 'Standard Room', status: 'cleaning', guestName: '', notes: '', cleaningStartedAt: started, signedInAt: null, updatedAt: 6 }
    ];
    const incoming = [
        { id: 11, floor: 1, wing: 'Rooms 9–16', type: '2-Queen Suite', status: 'dirty', guestName: '', notes: '', cleaningStartedAt: null },
        { id: 101, floor: 1, wing: 'OYO 100s', type: 'Standard Room', status: 'clean', guestName: '', notes: '', cleaningStartedAt: null },
        { id: 50, floor: 1, wing: 'Rooms 1–8', type: 'Suite', status: 'dirty', guestName: '', notes: '', cleaningStartedAt: null }
    ];

    const merged = mergeImportedRooms(existing, incoming);

    assert.equal(merged[0].status, 'occupied');
    assert.equal(merged[0].guestName, 'Ana Ruiz');
    assert.equal(merged[0].notes, 'Late checkout');
    assert.equal(merged[0].updatedAt, 5);
    assert.equal(merged[1].status, 'cleaning');
    assert.equal(merged[1].cleaningStartedAt, started);
    // A room the list did not have before takes the file's own status.
    assert.equal(merged[2].status, 'dirty');
    // A file that supplies a name for an occupied suite wins over the old one.
    assert.equal(mergeImportedRooms(existing, [{ ...incoming[0], guestName: 'Luis Ortega' }])[0].guestName, 'Luis Ortega');
    // The board's status wins, so a suite the file calls clean stays occupied
    // and keeps its guest; leaving "occupied" is what clears the name, and the
    // desk does that on check-out or a status change (see App.jsx).
    assert.equal(
        mergeImportedRooms(existing, [{ ...incoming[0], status: 'clean' }])[0].guestName,
        'Ana Ruiz'
    );
});
