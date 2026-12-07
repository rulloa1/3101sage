import { normaliseTransfers } from './transferService.js';

// DIRECT RESERVATIONS
// Bookings the property controls itself, independent of OYO. Every entry
// carries a `source` so that when real OYO extranet sync exists, synced
// bookings can be merged in by id without ever touching what staff typed in
// here by hand — direct and OYO reservations share one list but never
// overwrite each other.

const STORAGE_KEY = 'sage_reservations_v1';

// Where a booking came from. Direct-type sources pay no commission; the rest
// are booking sites (OTAs) whose bookings staff copy in from the channel
// manager or extranet until a channel-manager sync exists.
export const SOURCES = ['direct', 'phone', 'walk-in', 'corporate', 'booking', 'expedia', 'airbnb', 'google', 'oyo'];
export const SOURCE_LABELS = {
    direct: 'Direct (website)',
    phone: 'Phone',
    'walk-in': 'Walk-in',
    corporate: 'Corporate account',
    booking: 'Booking.com',
    expedia: 'Expedia',
    airbnb: 'Airbnb',
    google: 'Google',
    oyo: 'OYO'
};
export const DIRECT_SOURCES = ['direct', 'phone', 'walk-in', 'corporate'];
export function isDirectSource(source) {
    return DIRECT_SOURCES.includes(source);
}
export const STATUSES = ['upcoming', 'checked-in', 'checked-out', 'cancelled'];
export const CHANNELS = ['staff', 'voice', 'whatsapp'];

function todayISO() {
    const date = new Date();
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function emptyReservation() {
    return {
        id: null,
        roomId: null,
        guestName: '',
        phone: '',
        checkIn: todayISO(),
        checkOut: todayISO(),
        rate: 0,
        source: 'direct',
        channel: 'staff',
        status: 'upcoming',
        notes: '',
        createdAt: null,
        waitingForKeyAt: null,
        keyEtaMinutes: null,
        checkedInAt: null,
        checkedOutAt: null,
        // Room moves, kept for 3101's own records only (see transferService).
        transfers: []
    };
}

function normalise(raw) {
    const base = emptyReservation();
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string') return null;
    return {
        ...base,
        id: raw.id,
        roomId: raw.roomId != null && raw.roomId !== '' && Number.isFinite(Number(raw.roomId)) ? Number(raw.roomId) : null,
        guestName: typeof raw.guestName === 'string' ? raw.guestName.slice(0, 80) : '',
        phone: typeof raw.phone === 'string' ? raw.phone.slice(0, 32) : '',
        checkIn: typeof raw.checkIn === 'string' ? raw.checkIn.slice(0, 10) : base.checkIn,
        checkOut: typeof raw.checkOut === 'string' ? raw.checkOut.slice(0, 10) : base.checkOut,
        rate: Number.isFinite(Number(raw.rate)) ? Number(raw.rate) : 0,
        source: SOURCES.includes(raw.source) ? raw.source : 'direct',
        channel: CHANNELS.includes(raw.channel) ? raw.channel : 'staff',
        status: STATUSES.includes(raw.status) ? raw.status : 'upcoming',
        notes: typeof raw.notes === 'string' ? raw.notes.slice(0, 200) : '',
        createdAt: Number(raw.createdAt) || Date.now(),
        waitingForKeyAt: Number(raw.waitingForKeyAt) > 0 ? Number(raw.waitingForKeyAt) : null,
        keyEtaMinutes: Number.isInteger(raw.keyEtaMinutes) && raw.keyEtaMinutes >= 0 && raw.keyEtaMinutes <= 1440
            ? raw.keyEtaMinutes : null,
        checkedInAt: raw.checkedInAt ? Number(raw.checkedInAt) : null,
        checkedOutAt: raw.checkedOutAt ? Number(raw.checkedOutAt) : null,
        transfers: normaliseTransfers(raw.transfers)
    };
}

export function loadReservations() {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        if (!Array.isArray(raw)) return [];
        return raw.map(normalise).filter(Boolean);
    } catch (e) {
        return [];
    }
}

export function saveReservations(list) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {}
}

// Stays are half-open intervals: a new arrival may use a room on the day
// the previous guest checks out. Unassigned bookings do not block a room.
export function validateReservation(list, fields, rooms, editing = null) {
    const validDate = value => {
        if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const date = new Date(`${value}T00:00:00Z`);
        return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
    };
    if (!fields.guestName?.trim()) return 'resInvalidGuest';
    if (!validDate(fields.checkIn) || !validDate(fields.checkOut) || fields.checkOut <= fields.checkIn) return 'resInvalidDates';
    if (editing?.status === 'checked-in' && fields.roomId !== editing.roomId) return 'resInHouseRoomLocked';
    if (fields.roomId != null && !rooms.some(room => room.id === fields.roomId)) return 'resInvalidRoom';
    if (fields.roomId != null && (!editing || ['upcoming', 'checked-in'].includes(editing.status))) {
        const conflict = list.some(r => r.id !== editing?.id && ['upcoming', 'checked-in'].includes(r.status)
            && r.roomId === fields.roomId && fields.checkIn < r.checkOut && r.checkIn < fields.checkOut);
        if (conflict) return 'resRoomConflict';
    }
    return null;
}

export function createReservation(list, fields) {
    const entry = normalise({
        ...fields,
        id: `R_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        status: 'upcoming',
        createdAt: Date.now()
    });
    return [...list, entry];
}

export function updateReservation(list, id, fields) {
    return list.map(r => (r.id === id ? normalise({ ...r, ...fields }) : r));
}

export function cancelReservation(list, id) {
    return list.map(r => (r.id === id ? { ...r, status: 'cancelled' } : r));
}

export function checkInReservation(list, id) {
    return list.map(r => (r.id === id && r.status === 'upcoming'
        ? { ...r, status: 'checked-in', checkedInAt: Date.now(), waitingForKeyAt: null, keyEtaMinutes: null }
        : r));
}

export function updateKeyRequest(list, id, etaMinutes = null) {
    return list.map(r => {
        if (r.id !== id || r.status !== 'upcoming') return r;
        if (etaMinutes === null) {
            return r.waitingForKeyAt ? r : { ...r, waitingForKeyAt: Date.now(), keyEtaMinutes: null };
        }
        if (!r.waitingForKeyAt || !Number.isInteger(etaMinutes) || etaMinutes < 0 || etaMinutes > 1440) return r;
        return { ...r, keyEtaMinutes: etaMinutes };
    });
}

export function checkOutReservation(list, id) {
    return list.map(r => (r.id === id && r.status === 'checked-in' ? { ...r, status: 'checked-out', checkedOutAt: Date.now() } : r));
}

// A room's checkout flow (front desk / housekeeping) and a reservation's
// checkout are the same real-world event — this finds the open booking for a
// room so checking a guest out in one place closes it in both, instead of
// staff having to remember to repeat the action here too.
export function findOpenReservationForRoom(list, roomId) {
    return list.find(r => r.roomId === Number(roomId) && r.status === 'checked-in') || null;
}

export function isToday(dateStr) {
    return dateStr === todayISO();
}

// Merges reservations an AI agent (voice or WhatsApp) booked, fetched from
// its Worker, into the local list without duplicating ones already synced
// in over the live sync relay.
export function mergeAgentReservations(list, agentReservations) {
    const known = new Set(list.map(r => r.id));
    const toAdd = agentReservations.map(normalise).filter(r => r && !known.has(r.id));
    return toAdd.length ? [...list, ...toAdd] : list;
}

export function groupReservations(list) {
    const active = list.filter(r => r.status !== 'cancelled');
    return {
        waitingForKey: active.filter(r => r.status === 'upcoming' && r.waitingForKeyAt)
            .sort((a, b) => a.waitingForKeyAt - b.waitingForKeyAt),
        arrivingToday: active.filter(r => r.status === 'upcoming' && !r.waitingForKeyAt && isToday(r.checkIn)),
        departingToday: active.filter(r => r.status === 'checked-in' && isToday(r.checkOut)),
        inHouse: active.filter(r => r.status === 'checked-in' && !isToday(r.checkOut)),
        upcoming: active.filter(r => r.status === 'upcoming' && !r.waitingForKeyAt && !isToday(r.checkIn))
            .sort((a, b) => a.checkIn.localeCompare(b.checkIn)),
        checkedOut: list.filter(r => r.status === 'checked-out'),
        cancelled: list.filter(r => r.status === 'cancelled')
    };
}

// ---- Availability ------------------------------------------------------------

function addDaysISO(iso, days) {
    const date = new Date(`${iso}T00:00:00Z`);
    date.setUTCDate(date.getUTCDate() + days);
    return date.toISOString().slice(0, 10);
}

export function nightsBetween(checkIn, checkOut) {
    const a = Date.parse(`${checkIn}T00:00:00Z`);
    const b = Date.parse(`${checkOut}T00:00:00Z`);
    if (!Number.isFinite(a) || !Number.isFinite(b) || b <= a) return 0;
    return Math.round((b - a) / 86400000);
}

// A rooms x nights grid of who holds each room each night, so the desk can see
// open nights before taking a phone booking or copying one in from a booking
// site. Unassigned bookings are counted per night so they are not forgotten.
export function availabilityGrid(list, rooms, startISO = todayISO(), days = 14) {
    const dates = Array.from({ length: days }, (_, i) => addDaysISO(startISO, i));
    const live = list.filter(r => ['upcoming', 'checked-in'].includes(r.status));
    const rows = rooms.map(room => ({
        room,
        nights: dates.map(date => live.find(r => r.roomId === room.id && r.checkIn <= date && date < r.checkOut) || null)
    }));
    const unassigned = dates.map(date => live.filter(r => r.roomId == null && r.checkIn <= date && date < r.checkOut).length);
    const free = dates.map((_, i) => rows.filter(row => !row.nights[i] && !['maintenance'].includes(row.room.status)).length - unassigned[i]);
    return { dates, rows, unassigned, free };
}
