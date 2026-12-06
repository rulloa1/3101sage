// 3101 SAGE RD — 32-SUITE INVENTORY
//
// Verified from public records / OTA listings:
//   • exterior corridors (HotelPlanner, EventGuru, HRS, OYO #90631; listings say 30 suites)
//   • all-suite product with full kitchens (dishwasher, microwave, fridge, range)
//   • one- and two-bedroom suites; 1 queen, 2 queen and accessible configurations
//
// Suite numbers are the property's real ones: 1–32, kept in three groups in
// the order the desk works them (9–16, 1–8, 17–32). Floors are real: odd
// suites are on the ground floor (1), even suites upstairs (2). Bed types and
// the statuses below are still placeholders — import the owner's room list to
// replace them; the rest of the app adapts automatically.
export const MODEL_ROOM_GROUPS = [
    { label: "Rooms 9–16", from: 9, to: 16 },
    { label: "Rooms 1–8", from: 1, to: 8 },
    { label: "Rooms 17–32", from: 17, to: 32 }
];

export function createInitialRooms() {
    const now = Date.now();

    return [
        // ── Rooms 9–16 ──
        { id: 9, floor: 1, wing: "Rooms 9–16", type: "1BR Queen Suite", status: "clean", notes: "", cleaningStartedAt: null },
        { id: 10, floor: 2, wing: "Rooms 9–16", type: "1BR Queen Suite", status: "dirty", notes: "Check-in 3 PM", cleaningStartedAt: null },
        { id: 11, floor: 1, wing: "Rooms 9–16", type: "2-Queen Suite", status: "occupied", notes: "", cleaningStartedAt: null },
        { id: 12, floor: 2, wing: "Rooms 9–16", type: "2BR 2-Queen Suite", status: "cleaning", notes: "", cleaningStartedAt: now - (12 * 60 * 1000) },
        { id: 13, floor: 1, wing: "Rooms 9–16", type: "Studio Queen Suite", status: "clean", notes: "", cleaningStartedAt: null },
        { id: 14, floor: 2, wing: "Rooms 9–16", type: "1BR Queen Suite", status: "occupied", notes: "", cleaningStartedAt: null },
        { id: 15, floor: 1, wing: "Rooms 9–16", type: "2-Queen Suite", status: "dirty", notes: "High priority turnover", cleaningStartedAt: null },
        { id: 16, floor: 2, wing: "Rooms 9–16", type: "2BR 2-Queen Suite", status: "clean", notes: "", cleaningStartedAt: null },

        // ── Rooms 1–8 ──
        { id: 1, floor: 1, wing: "Rooms 1–8", type: "1BR Queen Suite", status: "occupied", notes: "", cleaningStartedAt: null },
        { id: 2, floor: 2, wing: "Rooms 1–8", type: "Studio Queen Suite", status: "dnd", notes: "Guest requested privacy", cleaningStartedAt: null },
        { id: 3, floor: 1, wing: "Rooms 1–8", type: "2-Queen Suite", status: "occupied", notes: "", cleaningStartedAt: null },
        { id: 4, floor: 2, wing: "Rooms 1–8", type: "1BR Queen Suite", status: "dirty", notes: "Late checkout 1 PM", cleaningStartedAt: null },
        { id: 5, floor: 1, wing: "Rooms 1–8", type: "Accessible Queen Suite", status: "clean", notes: "", cleaningStartedAt: null },
        { id: 6, floor: 2, wing: "Rooms 1–8", type: "2BR 2-Queen Suite", status: "occupied", notes: "", cleaningStartedAt: null },
        { id: 7, floor: 1, wing: "Rooms 1–8", type: "1BR Queen Suite", status: "maintenance", notes: "AC leak reported", cleaningStartedAt: null },
        { id: 8, floor: 2, wing: "Rooms 1–8", type: "1BR Queen Suite", status: "clean", notes: "", cleaningStartedAt: null },

        // ── Rooms 17–32 ──
        { id: 17, floor: 1, wing: "Rooms 17–32", type: "2-Queen Suite", status: "occupied", notes: "", cleaningStartedAt: null },
        { id: 18, floor: 2, wing: "Rooms 17–32", type: "2BR 2-Queen Suite", status: "dirty", notes: "High priority turnover", cleaningStartedAt: null },
        { id: 19, floor: 1, wing: "Rooms 17–32", type: "1BR Queen Suite", status: "cleaning", notes: "", cleaningStartedAt: now - (8 * 60 * 1000) },
        { id: 20, floor: 2, wing: "Rooms 17–32", type: "Studio Queen Suite", status: "dnd", notes: "Do not disturb", cleaningStartedAt: null },
        { id: 21, floor: 1, wing: "Rooms 17–32", type: "2-Queen Suite", status: "clean", notes: "", cleaningStartedAt: null },
        { id: 22, floor: 2, wing: "Rooms 17–32", type: "1BR Queen Suite", status: "occupied", notes: "", cleaningStartedAt: null },
        { id: 23, floor: 1, wing: "Rooms 17–32", type: "2BR 2-Queen Suite", status: "dirty", notes: "", cleaningStartedAt: null },
        { id: 24, floor: 2, wing: "Rooms 17–32", type: "Accessible Queen Suite", status: "occupied", notes: "", cleaningStartedAt: null },
        { id: 25, floor: 1, wing: "Rooms 17–32", type: "Studio Queen Suite", status: "clean", notes: "", cleaningStartedAt: null },
        { id: 26, floor: 2, wing: "Rooms 17–32", type: "1BR Queen Suite", status: "occupied", notes: "", cleaningStartedAt: null },
        { id: 27, floor: 1, wing: "Rooms 17–32", type: "2-Queen Suite", status: "dirty", notes: "Extra towels requested", cleaningStartedAt: null },
        { id: 28, floor: 2, wing: "Rooms 17–32", type: "2BR 2-Queen Suite", status: "occupied", notes: "", cleaningStartedAt: null },
        { id: 29, floor: 1, wing: "Rooms 17–32", type: "1BR Queen Suite", status: "dirty", notes: "", cleaningStartedAt: null },
        { id: 30, floor: 2, wing: "Rooms 17–32", type: "Studio Queen Suite", status: "clean", notes: "", cleaningStartedAt: null },
        { id: 31, floor: 1, wing: "Rooms 17–32", type: "1BR Queen Suite", status: "clean", notes: "", cleaningStartedAt: null },
        { id: 32, floor: 2, wing: "Rooms 17–32", type: "2-Queen Suite", status: "dirty", notes: "", cleaningStartedAt: null }
    ];
}

export const initialRooms = createInitialRooms();
