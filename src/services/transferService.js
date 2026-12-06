// ROOM MOVES BETWEEN THE TWO PROPERTIES
// A guest can be moved from any room to any other room, on either side
// (Sage Rd suites 1–32, OYO garage rooms 101–510) or between them.
//
// The record stays in 3101's own data only: on the reservation (its
// `transfers` list) and on both folios. RoomSync has no feed, export or
// login for OYO, and nothing here adds one.
//
// Folios merge across devices by entry id, so a move never deletes entries.
// It adds a matched pair instead: a credit for the open balance on the old
// room and the same amount on the new room. Cash already taken stays in the
// envelope it was filed under; only what is still owed moves.
import { propertyOf } from '../constants/properties.js';
import { getFolio, folioTotals, money } from './folioService.js';

export const TRANSFER_REASONS = [
    { id: 'maintenance', en: 'Room issue / maintenance', es: 'Problema en la habitación' },
    { id: 'guest-request', en: 'Guest request', es: 'Solicitud del huésped' },
    { id: 'upgrade', en: 'Upgrade', es: 'Mejora de habitación' },
    { id: 'overbooked', en: 'Overbooked / availability', es: 'Sobreventa / disponibilidad' },
    { id: 'long-stay', en: 'Long stay', es: 'Estancia larga' },
    { id: 'other', en: 'Other', es: 'Otro' }
];

const REASON_IDS = TRANSFER_REASONS.map(r => r.id);

export function normaliseTransfers(raw) {
    if (!Array.isArray(raw)) return [];
    return raw
        .filter(t => t && Number.isFinite(Number(t.from)) && Number.isFinite(Number(t.to)))
        .slice(-20)
        .map(t => ({
            from: Number(t.from),
            to: Number(t.to),
            fromProperty: t.fromProperty === 'oyo' ? 'oyo' : 'sage',
            toProperty: t.toProperty === 'oyo' ? 'oyo' : 'sage',
            reason: REASON_IDS.includes(t.reason) ? t.reason : 'other',
            note: typeof t.note === 'string' ? t.note.slice(0, 160) : '',
            balance: money(t.balance),
            at: Number(t.at) || 0
        }));
}

// Returns an error string, or null when the move can go ahead.
export function validateTransfer({ rooms, fromId, toId, reason }) {
    const from = rooms.find(r => r.id === Number(fromId));
    const to = rooms.find(r => r.id === Number(toId));
    if (!from) return 'Pick the room the guest is in.';
    if (from.status !== 'occupied') return `Room ${from.id} is not occupied.`;
    if (!to) return 'Pick the room to move the guest to.';
    if (to.id === from.id) return 'Pick a different room.';
    if (to.status !== 'clean') return `Room ${to.id} is not clean and ready.`;
    if (!REASON_IDS.includes(reason)) return 'Pick a reason for the move.';
    return null;
}

function entryId(prefix, at) {
    return `${prefix}_${at}_${Math.random().toString(36).slice(2, 7)}`;
}

// Applies a move to rooms, reservations and the ledger. Pure: returns the new
// values plus the transfer record, and leaves the inputs untouched.
export function transferGuest({ rooms, reservations, ledger, fromId, toId, reason, note = '', now = Date.now() }) {
    const error = validateTransfer({ rooms, fromId, toId, reason });
    if (error) return { error };

    const fromKey = String(Number(fromId));
    const toKey = String(Number(toId));
    const fromRoom = rooms.find(r => r.id === Number(fromId));
    const toRoom = rooms.find(r => r.id === Number(toId));
    const fromFolio = getFolio(ledger, fromKey);
    const toFolio = getFolio(ledger, toKey);
    const balance = folioTotals(fromFolio).balance;
    const cleanNote = String(note || '').trim().slice(0, 160);

    const record = {
        from: fromRoom.id,
        to: toRoom.id,
        fromProperty: propertyOf(fromRoom),
        toProperty: propertyOf(toRoom),
        reason,
        note: cleanNote,
        balance,
        at: now
    };

    const nextRooms = rooms.map(r => {
        if (r.id === fromRoom.id) return { ...r, status: 'dirty', cleaningStartedAt: null, signedInAt: null };
        if (r.id === toRoom.id) return { ...r, status: 'occupied', cleaningStartedAt: null, signedInAt: null };
        return r;
    });

    let reservation = null;
    const nextReservations = (reservations || []).map(r => {
        if (r.roomId !== fromRoom.id || r.status !== 'checked-in') return r;
        reservation = {
            ...r,
            roomId: toRoom.id,
            transfers: [...normaliseTransfers(r.transfers), record]
        };
        return reservation;
    });

    const guest = fromFolio.guest || reservation?.guestName || '';
    const folios = { ...(ledger?.folios || {}) };
    const memo = `Room ${fromRoom.id} → ${toRoom.id}${cleanNote ? ` · ${cleanNote}` : ''}`;
    if (balance !== 0) {
        folios[fromKey] = {
            ...fromFolio,
            charges: [...fromFolio.charges, { id: entryId('c_mv', now), label: 'Room move · balance carried forward', amount: money(-balance), note: memo, at: now }]
        };
    }
    folios[toKey] = {
        ...toFolio,
        ...(guest ? { guest, guestAt: now } : {}),
        charges: balance !== 0
            ? [...toFolio.charges, { id: entryId('c_mv', now + 1), label: 'Room move · balance carried over', amount: balance, note: memo, at: now }]
            : toFolio.charges
    };

    return {
        rooms: nextRooms,
        reservations: nextReservations,
        ledger: { ...ledger, updatedAt: now, folios },
        record,
        reservation,
        guest
    };
}
