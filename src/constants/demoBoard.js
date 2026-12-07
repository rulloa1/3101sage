import { createInitialRooms } from './initialRooms.js';
import { createOyoGarageRooms } from './properties.js';

// THE SAMPLE BOARD
//
// The front desk is useful the minute it opens, but the owner has asked that
// invented numbers never pass as the property's own. So the desk runs in two
// modes: the owner's imported room list ('imported'), or this sample board,
// which is labelled "Sample data" everywhere it is drawn (see
// components/FrontDeskConsole.jsx) and can never be edited as real inventory.
//
// Suite numbers, floors, wings and bed types are the property's real model
// (see initialRooms.js and properties.js). The statuses, timers and notes in
// the garage block below are examples only, chosen so the board reads like a
// live shift: some rooms away, some mid-turn, some held for maintenance.
const GARAGE_NOTES = {
    3: 'Late checkout 1 PM',
    8: 'High priority turnover',
    10: 'AC filter change'
};

function sampleGarageRoom(room, now) {
    const unit = room.id % 100;

    if (unit === 3 || unit === 8) return { ...room, status: 'dirty', notes: GARAGE_NOTES[unit] };
    if (unit === 7) return { ...room, status: 'cleaning', cleaningStartedAt: now - 9 * 60 * 1000 };
    if (unit === 10) return { ...room, status: 'maintenance', notes: GARAGE_NOTES[10] };
    if (unit === 4) return { ...room, status: 'clean', notes: '' };
    // 1, 2, 5, 6, 9 — a guest is in the room.
    return { ...room, status: 'occupied', notes: '' };
}

/**
 * 32 Sage Rd suites + 50 garage rooms (101–510) with example housekeeping
 * states. Regenerated per load; never written to the inventory record.
 */
export function createDemoRooms() {
    const now = Date.now();
    const sage = createInitialRooms();
    const garage = createOyoGarageRooms().map(room => sampleGarageRoom(room, now));
    return [...sage, ...garage];
}
