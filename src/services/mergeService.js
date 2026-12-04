// MERGING SHARED STATE
// Every device keeps its own copy of the rooms, the cash ledger and the
// checkout log, and sends its copy to the others over the sync channel. These
// functions combine two copies so that no device's changes are lost:
//
// - Rooms: each room carries `updatedAt` (when it was last changed on any
//   device). The newer version of each room wins, room by room.
//   An import or a reset replaces the whole list: it gets a new `generation`,
//   and a list from a newer generation replaces an older one outright.
// - Ledger: charges, payments and envelopes are kept by id, so entries
//   added on two devices at the same time both survive. Envelope amounts are
//   recounted from the cash payments that went into them.
// - Checkout log: entries kept by id; "clear log" is recorded as `clearedAt`,
//   and only entries after the newest clear survive.
//
// All functions are pure: they never mutate their inputs.

import { money } from './folioService.js';

// ---- Rooms -----------------------------------------------------------------

export function inventoryGeneration(record) {
    if (!record) return 0;
    const gen = Number(record.generation);
    if (Number.isFinite(gen) && gen > 0) return gen;
    const imported = Number(record.importedAt);
    return Number.isFinite(imported) && imported > 0 ? imported : 0;
}

function stamp(room) {
    const at = Number(room && room.updatedAt);
    return Number.isFinite(at) && at > 0 ? at : 0;
}

// Newer room wins; on a tie the local copy is kept so a device never flips
// back and forth on an echo of its own state.
export function mergeRooms(local, incoming) {
    const byId = new Map(local.map(room => [room.id, room]));
    let changed = false;
    incoming.forEach((room) => {
        const mine = byId.get(room.id);
        if (!mine) {
            byId.set(room.id, room);
            changed = true;
        } else if (stamp(room) > stamp(mine)) {
            byId.set(room.id, room);
            changed = true;
        }
    });
    if (!changed) return local;
    const order = [...local.map(r => r.id), ...incoming.map(r => r.id).filter(id => !local.some(r => r.id === id))];
    return order.map(id => byId.get(id));
}

// Returns the merged inventory record, or the local record unchanged (same
// object) when the incoming copy adds nothing.
export function mergeInventory(local, incomingRooms, incomingMeta = {}) {
    const mine = inventoryGeneration(local);
    const theirs = inventoryGeneration(incomingMeta);
    if (theirs > mine) {
        return {
            ...local,
            source: incomingMeta.source === 'imported' ? 'imported' : 'model',
            importedAt: incomingMeta.importedAt || null,
            fileName: incomingMeta.fileName || null,
            generation: theirs,
            rooms: incomingRooms
        };
    }
    if (theirs < mine) return local;
    const rooms = mergeRooms(local.rooms, incomingRooms);
    return rooms === local.rooms ? local : { ...local, rooms };
}

// Applies a local edit. `base` is the list the edit was made from and `next`
// the edited list; a room that is a different object from its `base` version
// is one this device just changed. Only those rooms are stamped and written
// onto `latest` (which may already hold newer rooms merged in from other
// devices since `base` was rendered), so an edit never rolls back a room it
// did not touch.
export function applyLocalRoomChanges(latest, base, next, now = Date.now()) {
    const before = new Map(base.map(room => [room.id, room]));
    const changed = next.filter(room => before.get(room.id) !== room).map(room => ({ ...room, updatedAt: now }));
    if (!changed.length) return latest;
    const changedById = new Map(changed.map(room => [room.id, room]));
    const result = latest.map(room => changedById.get(room.id) || room);
    changed.forEach((room) => {
        if (!latest.some(r => r.id === room.id)) result.push(room);
    });
    return result.sort((a, b) => {
        const ia = next.findIndex(r => r.id === a.id);
        const ib = next.findIndex(r => r.id === b.id);
        return (ia < 0 ? Infinity : ia) - (ib < 0 ? Infinity : ib);
    });
}

// A single-room update applies only if it is at least as new as what this
// device has. Messages from older builds carry no stamp and are applied, as
// before.
export function shouldApplyRoomUpdate(localRoom, update) {
    if (!localRoom) return false;
    if (update.updatedAt == null) return true;
    return stamp(update) >= stamp(localRoom);
}

// ---- Ledger ----------------------------------------------------------------

function unionById(a = [], b = []) {
    const byId = new Map(a.map(item => [item.id, item]));
    b.forEach((item) => {
        if (!byId.has(item.id)) byId.set(item.id, item);
    });
    return [...byId.values()].sort((x, y) => (x.at || 0) - (y.at || 0));
}

function mergeFolio(a, b) {
    if (!a) return b;
    if (!b) return a;
    const aAt = Number(a.guestAt) || 0;
    const bAt = Number(b.guestAt) || 0;
    const guestFrom = bAt > aAt || (!a.guest && b.guest) ? b : a;
    const merged = {
        ...a,
        guest: guestFrom.guest,
        charges: unionById(a.charges, b.charges),
        payments: unionById(a.payments, b.payments)
    };
    if (aAt || bAt) merged.guestAt = Math.max(aAt, bAt);
    else delete merged.guestAt;
    return merged;
}

function mergeEnvelope(a, b) {
    if (!a) return b;
    if (!b) return a;
    // Once dropped on any device, an envelope stays dropped (earliest drop wins).
    let dropped = a.droppedAt ? a : (b.droppedAt ? b : null);
    if (a.droppedAt && b.droppedAt) dropped = a.droppedAt <= b.droppedAt ? a : b;
    return {
        ...a,
        openedAt: Math.min(a.openedAt || Infinity, b.openedAt || Infinity),
        droppedAt: dropped ? dropped.droppedAt : null,
        dropId: dropped ? dropped.dropId : null
    };
}

export function mergeLedger(local, incoming) {
    if (!incoming || !incoming.folios) return local;
    if (!local || !local.folios) return incoming;

    const folios = { ...local.folios };
    Object.keys(incoming.folios).forEach((roomId) => {
        folios[roomId] = mergeFolio(local.folios[roomId], incoming.folios[roomId]);
    });

    const envelopesById = new Map((local.envelopes || []).map(e => [e.id, e]));
    (incoming.envelopes || []).forEach((e) => {
        envelopesById.set(e.id, mergeEnvelope(envelopesById.get(e.id), e));
    });

    // Recount each envelope from the cash payments filed under it, so two
    // devices adding to the same envelope add up instead of overwriting.
    const cashByEnvelope = new Map();
    Object.values(folios).forEach((folio) => {
        (folio.payments || []).forEach((p) => {
            if (p.method === 'cash' && p.envelope) {
                cashByEnvelope.set(p.envelope, money((cashByEnvelope.get(p.envelope) || 0) + money(p.amount)));
            }
        });
    });
    const envelopes = [...envelopesById.values()].map(e => (
        cashByEnvelope.has(e.id) ? { ...e, amount: cashByEnvelope.get(e.id) } : e
    ));

    return {
        ...local,
        updatedAt: Math.max(Number(local.updatedAt) || 0, Number(incoming.updatedAt) || 0),
        folios,
        envelopes
    };
}

// Cheap equality for "did the merge change anything?" checks.
export function sameLedger(a, b) {
    return JSON.stringify(a) === JSON.stringify(b);
}

// ---- Checkout log ----------------------------------------------------------

export function mergeCheckoutLog(localLog, localClearedAt, incomingLog, incomingClearedAt) {
    const clearedAt = Math.max(Number(localClearedAt) || 0, Number(incomingClearedAt) || 0);
    const byId = new Map();
    [...(localLog || []), ...(incomingLog || [])].forEach((entry) => {
        if (entry && entry.id && !byId.has(entry.id) && (Number(entry.timestamp) || 0) > clearedAt) {
            byId.set(entry.id, entry);
        }
    });
    const log = [...byId.values()].sort((a, b) => a.timestamp - b.timestamp);
    return { log, clearedAt };
}
