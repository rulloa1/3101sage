// CLEAN NEXT
// Most hotel systems show which rooms are dirty. This decides which dirty room
// to clean first, from who is actually coming today: a guest already waiting
// for a key, a booking arriving in that suite, arrivals with no suite yet, and
// what the desk wrote in the notes. Ties keep the walking order (wing, floor,
// number) so a housekeeper sweeps one section instead of crossing the site.
//
// Pure function: rooms and reservations in, an ordered list with plain reasons
// out. Nothing is stored and no guest details leave the device.

const WEIGHT = {
    'guest-waiting': 400,
    'arrival-today': 200,
    'needed-for-arrivals': 120,
    'early-checkin': 90,
    vip: 60,
    'arrival-tomorrow': 25,
    'late-checkout': -80
};

const LIVE = ['upcoming', 'checked-in'];

function localISO(date = new Date()) {
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function addDays(iso, days) {
    const date = new Date(`${iso}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

function walkOrder(a, b) {
    return String(a.wing || '').localeCompare(String(b.wing || ''), undefined, { numeric: true })
        || (Number(a.floor) || 0) - (Number(b.floor) || 0)
        || Number(a.id) - Number(b.id);
}

/**
 * @returns {{ queue: Array<{ room, score, reasons: string[] }>, ready: number, inProgress: number, arrivals: number, short: number }}
 */
export function planTurnovers({ rooms = [], reservations = [], today = localISO() } = {}) {
    const tomorrow = addDays(today, 1);
    const live = reservations.filter(r => r && LIVE.includes(r.status));
    // Still to arrive today: upcoming, due today or earlier, not yet gone.
    const arriving = live.filter(r => r.status === 'upcoming' && r.checkIn <= today && r.checkOut > today);
    const arrivingByRoom = new Map();
    arriving.forEach(r => { if (r.roomId != null) arrivingByRoom.set(Number(r.roomId), r); });
    const tomorrowRooms = new Set(live
        .filter(r => r.status === 'upcoming' && r.checkIn === tomorrow && r.roomId != null)
        .map(r => Number(r.roomId)));

    const ready = rooms.filter(r => r.status === 'clean');
    const freeReady = ready.filter(r => !arrivingByRoom.has(Number(r.id))).length;
    const unassigned = arriving.filter(r => r.roomId == null).length;
    const short = Math.max(0, unassigned - freeReady);

    const scored = rooms
        .filter(r => r.status === 'dirty')
        .map((room) => {
            const reasons = [];
            const arrival = arrivingByRoom.get(Number(room.id));
            if (arrival) reasons.push(arrival.waitingForKeyAt ? 'guest-waiting' : 'arrival-today');
            const notes = String(room.notes || '');
            if (/early\s*check[\s-]?in/i.test(notes)) reasons.push('early-checkin');
            if (/\bVIP\b/i.test(notes)) reasons.push('vip');
            if (/late\s*check[\s-]?out/i.test(notes)) reasons.push('late-checkout');
            if (!arrival && tomorrowRooms.has(Number(room.id))) reasons.push('arrival-tomorrow');
            return { room, arrival: Boolean(arrival), reasons };
        });

    // Arrivals with no suite yet: the first `short` suites that no one else
    // has claimed get pulled forward, in walking order.
    let toCover = short;
    [...scored]
        .filter(item => !item.arrival && !item.reasons.includes('late-checkout'))
        .sort((a, b) => walkOrder(a.room, b.room))
        .forEach((item) => {
            if (toCover > 0) {
                item.reasons.push('needed-for-arrivals');
                toCover -= 1;
            }
        });

    const queue = scored
        .map(({ room, reasons }) => ({ room, reasons, score: reasons.reduce((sum, r) => sum + (WEIGHT[r] || 0), 0) }))
        .sort((a, b) => b.score - a.score || walkOrder(a.room, b.room));

    return {
        queue,
        ready: ready.length,
        inProgress: rooms.filter(r => r.status === 'cleaning').length,
        arrivals: arriving.length,
        short
    };
}
