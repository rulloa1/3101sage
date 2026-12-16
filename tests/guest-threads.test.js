import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildDeskThreads, mergeThreadMessages, lastIncomingChannel } from '../src/services/guestThreads.js';

test('one Messages row per suite merges the guest dashboard chat and its linked WhatsApp thread', () => {
    const guestChats = {
        23: { room: 23, messages: [{ id: 'g1', at: 100, body: 'Towels please', staff: false }] },
        9: { room: 9, messages: [] }
    };
    const conversations = [
        { phone: '+15550000023', roomId: 23, guestName: 'Ana', lastBody: 'Hola', lastAt: 200, lastDirection: 'in', unread: true, botActive: false },
        { phone: '+15550000099', roomId: null, lastBody: 'AC broken', lastAt: 150, lastDirection: 'in', unread: false, botActive: true },
        { phone: '+15550000001', roomId: 7, lastBody: 'Front desk?', lastAt: 50, lastDirection: 'out', unread: false }
    ];
    const threads = buildDeskThreads({ guestChats, conversations, seenAt: () => 0 });
    assert.equal(threads.length, 4);

    const suite23 = threads.find((t) => t.room === 23);
    assert.ok(suite23.portal && suite23.conv);
    assert.equal(suite23.conv.phone, '+15550000023');
    assert.equal(suite23.lastBody, 'Hola'); // newest message across both channels
    assert.equal(suite23.unread, true);
    assert.equal(suite23.botHandedOff, true);

    const suite9 = threads.find((t) => t.room === 9);
    assert.equal(suite9.conv, null);

    // WhatsApp conversations with no dashboard suite keep their own row.
    assert.ok(threads.some((t) => t.conv?.phone === '+15550000099' && t.portal === null));
    assert.ok(threads.some((t) => t.conv?.phone === '+15550000001' && t.roomId === 7 && t.portal === null));
});

test('a dashboard chat is unread only until the newest guest message is marked seen', () => {
    const guestChats = { 23: { room: 23, messages: [{ id: 'g1', at: 100, body: 'Hi', staff: false }] } };
    const unseen = buildDeskThreads({ guestChats, conversations: [], seenAt: () => 0 })[0];
    assert.equal(unseen.unread, true);
    const seen = buildDeskThreads({ guestChats, conversations: [], seenAt: () => 100 })[0];
    assert.equal(seen.unread, false);
});

test('merged thread orders dashboard and WhatsApp messages by time and marks the channel', () => {
    const merged = mergeThreadMessages(
        [{ id: 'g1', at: 300, body: 'Desk reply', staff: true }],
        [
            { id: 'w1', body: 'Hi from WhatsApp', direction: 'in', timestamp: 100 },
            { id: 'w2', body: 'Desk on WhatsApp', direction: 'out', timestamp: 200 }
        ]
    );
    assert.deepEqual(merged.map((m) => [m.channel, m.side, m.body]), [
        ['whatsapp', 'in', 'Hi from WhatsApp'],
        ['whatsapp', 'out', 'Desk on WhatsApp'],
        ['dashboard', 'out', 'Desk reply']
    ]);
    assert.equal(lastIncomingChannel(merged), 'whatsapp');
    assert.equal(lastIncomingChannel(mergeThreadMessages([{ id: 'g2', at: 400, body: 'Guest again', staff: false }], [])), 'dashboard');
});
