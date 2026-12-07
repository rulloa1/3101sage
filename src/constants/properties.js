// 3101 Sage Rd is two properties on one site:
//   • the Sage Rd suites (1–32): a separate entity that 3101 manages
//   • the garage building ("the OYO rooms"): 50 rooms numbered by floor,
//     101–110, 201–210, 301–310, 401–410, 501–510
// The room number alone says which side a room is on, so the split needs no
// extra field in the synced inventory and older devices keep working.
import { createInitialRooms } from './initialRooms.js';

export const OYO_FLOORS = [1, 2, 3, 4, 5];
export const OYO_ROOMS_PER_FLOOR = 10;
export const OYO_ROOM_TYPE = 'Standard Room';

export const PROPERTIES = [
    { id: 'sage', label: { en: 'Sage Rd suites', es: 'Suites Sage Rd' }, short: 'Sage Rd' },
    { id: 'oyo', label: { en: 'OYO garage rooms', es: 'Habitaciones OYO (garaje)' }, short: 'OYO' }
];

export function propertyOf(room) {
    return Number(room?.id) >= 100 ? 'oyo' : 'sage';
}

export function propertyLabel(id, lang = 'en') {
    const property = PROPERTIES.find(p => p.id === id);
    if (!property) return '';
    return property.label[lang] || property.label.en;
}

export function oyoWingLabel(floor) {
    return `OYO ${floor}00s`;
}

// The 50 garage rooms. Room types and statuses are placeholders until the
// real list is imported: every room starts clean with a standard room type.
export function createOyoGarageRooms() {
    const rooms = [];
    OYO_FLOORS.forEach(floor => {
        for (let n = 1; n <= OYO_ROOMS_PER_FLOOR; n += 1) {
            rooms.push({
                id: floor * 100 + n,
                floor,
                wing: oyoWingLabel(floor),
                type: OYO_ROOM_TYPE,
                status: 'clean',
                notes: '',
                cleaningStartedAt: null
            });
        }
    });
    return rooms;
}

// The 32 Sage Rd suites in the three sections the desk works them
// (9–16, 1–8, 17–32), with real suite numbers and floors (odd suites on the
// ground floor, even upstairs). Bed types come from the model list; every
// suite starts clean until the desk sets its real status.
export function createSageSuites() {
    return createInitialRooms().map(room => ({
        ...room,
        status: 'clean',
        notes: '',
        cleaningStartedAt: null
    }));
}

// Adds rooms whose numbers are not on the list yet; existing rooms (and their
// statuses) are never overwritten, and they keep their order (the desk works
// the Sage suites 9–16, 1–8, 17–32), with the new rooms after them.
// `prepend` puts the new rooms first instead (Sage suites before OYO rooms).
export function addMissingRooms(existing, additions, { prepend = false } = {}) {
    const have = new Set((existing || []).map(room => Number(room.id)));
    const added = additions.filter(room => !have.has(Number(room.id)));
    const rooms = prepend ? [...added, ...(existing || [])] : [...(existing || []), ...added];
    return { rooms, added: added.length };
}

export function countByProperty(rooms) {
    const counts = { sage: 0, oyo: 0 };
    (rooms || []).forEach(room => { counts[propertyOf(room)] += 1; });
    return counts;
}
