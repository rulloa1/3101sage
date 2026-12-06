// CASH FOLIOS
// What each suite owes, what has been paid, and which envelope is holding its
// cash. Kept in localStorage and mirrored over the same property sync channel
// the room inventory uses, so the front desk PC and a tablet agree.
//
// Envelopes are the paper habit the desk already has: every cash payment lands
// in that suite's current envelope, and a "drop" closes the open envelopes into
// one stamped batch so the drawer can be counted against it.

const STORAGE_KEY = 'sage_folios_v1';
const STATEMENT_ITEMS = 8;
const STATEMENT_VERSION = 1;

export function money(value) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0;
}

export function emptyLedger() {
    return { version: 1, updatedAt: Date.now(), folios: {}, envelopes: [] };
}

export function emptyFolio() {
    return { guest: '', charges: [], payments: [] };
}

function normaliseFolio(raw) {
    const folio = emptyFolio();
    if (!raw || typeof raw !== 'object') return folio;
    folio.guest = typeof raw.guest === 'string' ? raw.guest.slice(0, 80) : '';
    // When the guest name was last set, so two devices agree on the newest one.
    if (Number(raw.guestAt) > 0) folio.guestAt = Number(raw.guestAt);
    folio.charges = Array.isArray(raw.charges)
        ? raw.charges.filter(c => c && typeof c.id === 'string').map(c => ({
            id: c.id,
            label: String(c.label || 'Charge').slice(0, 60),
            amount: money(c.amount),
            note: typeof c.note === 'string' ? c.note.slice(0, 160) : '',
            at: Number(c.at) || Date.now()
        }))
        : [];
    folio.payments = Array.isArray(raw.payments)
        ? raw.payments.filter(p => p && typeof p.id === 'string').map(p => ({
            id: p.id,
            method: p.method === 'card' ? 'card' : 'cash',
            amount: money(p.amount),
            note: typeof p.note === 'string' ? p.note.slice(0, 160) : '',
            envelope: typeof p.envelope === 'string' ? p.envelope : null,
            source: typeof p.source === 'string' ? p.source.slice(0, 32) : null,
            at: Number(p.at) || Date.now()
        }))
        : [];
    return folio;
}

export function loadLedger() {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
        if (!raw || typeof raw !== 'object' || !raw.folios || typeof raw.folios !== 'object') {
            return emptyLedger();
        }
        const ledger = emptyLedger();
        ledger.updatedAt = Number(raw.updatedAt) || Date.now();
        Object.keys(raw.folios).forEach((roomId) => {
            ledger.folios[roomId] = normaliseFolio(raw.folios[roomId]);
        });
        ledger.envelopes = Array.isArray(raw.envelopes)
            ? raw.envelopes.filter(e => e && typeof e.id === 'string').map(e => ({
                id: e.id,
                roomId: String(e.roomId),
                amount: money(e.amount),
                openedAt: Number(e.openedAt) || Date.now(),
                droppedAt: e.droppedAt ? Number(e.droppedAt) : null,
                dropId: typeof e.dropId === 'string' ? e.dropId : null
            }))
            : [];
        return ledger;
    } catch (e) {
        return emptyLedger();
    }
}

export function saveLedger(ledger) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(ledger));
    } catch (e) {}
}

export function getFolio(ledger, roomId) {
    const key = String(roomId);
    return (ledger && ledger.folios && ledger.folios[key]) || emptyFolio();
}

export function folioTotals(folio) {
    const charged = folio.charges.reduce((sum, charge) => sum + money(charge.amount), 0);
    const paid = folio.payments.reduce((sum, payment) => sum + money(payment.amount), 0);
    const cash = folio.payments
        .filter(payment => payment.method === 'cash')
        .reduce((sum, payment) => sum + money(payment.amount), 0);
    return {
        charged: money(charged),
        paid: money(paid),
        cash: money(cash),
        balance: money(charged - paid)
    };
}

export function openEnvelope(ledger, roomId) {
    const key = String(roomId);
    return (ledger.envelopes || []).find(envelope => envelope.roomId === key && !envelope.droppedAt) || null;
}

function nextEnvelope(ledger, roomId) {
    const key = String(roomId);
    const count = (ledger.envelopes || []).filter(envelope => envelope.roomId === key).length + 1;
    return {
        id: `E-${key}-${String(count).padStart(2, '0')}`,
        roomId: key,
        amount: 0,
        openedAt: Date.now(),
        droppedAt: null,
        dropId: null
    };
}

function guestFields(folio, guest) {
    const name = typeof guest === 'string' ? guest.trim().slice(0, 80) : '';
    if (!name || name === folio.guest) return {};
    return { guest: name, guestAt: Date.now() };
}

export function recordCharge(ledger, roomId, { label, amount, note = '', guest }) {
    const key = String(roomId);
    const value = money(amount);
    if (!(value > 0)) return ledger;

    const folio = getFolio(ledger, key);
    const nextFolio = {
        ...folio,
        ...guestFields(folio, guest),
        charges: [
            ...folio.charges,
            {
                id: `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                label: label || 'Charge',
                amount: value,
                note,
                at: Date.now()
            }
        ]
    };

    return {
        ...ledger,
        updatedAt: Date.now(),
        folios: { ...ledger.folios, [key]: nextFolio }
    };
}

// `source` marks cash that arrived for a reason the ledger did not charge for
// (an early check-in fee is posted as its own charge), so reports can count it
// once instead of twice.
export function recordPayment(ledger, roomId, { method = 'cash', amount, note = '', guest, source = null }) {
    const key = String(roomId);
    const value = money(amount);
    if (!(value > 0)) return ledger;

    const folio = getFolio(ledger, key);
    const envelopes = [...(ledger.envelopes || [])];
    let envelopeId = null;

    if (method === 'cash') {
        const open = envelopes.find(envelope => envelope.roomId === key && !envelope.droppedAt);
        if (open) {
            open.amount = money(open.amount + value);
            envelopeId = open.id;
        } else {
            const created = nextEnvelope(ledger, key);
            created.amount = value;
            envelopes.push(created);
            envelopeId = created.id;
        }
    }

    const nextFolio = {
        ...folio,
        ...guestFields(folio, guest),
        payments: [
            ...folio.payments,
            {
                id: `p_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                method,
                amount: value,
                note,
                envelope: envelopeId,
                source,
                at: Date.now()
            }
        ]
    };

    return {
        ...ledger,
        updatedAt: Date.now(),
        folios: { ...ledger.folios, [key]: nextFolio },
        envelopes
    };
}

export function dropEnvelopes(ledger) {
    const stamp = Date.now();
    const dropId = `DROP-${new Date(stamp).toISOString().slice(5, 16).replace('T', ' ')}`;
    let total = 0;
    let count = 0;

    const envelopes = (ledger.envelopes || []).map((envelope) => {
        if (envelope.droppedAt) return envelope;
        if (envelope.amount > 0) {
            total = money(total + envelope.amount);
            count += 1;
        }
        return { ...envelope, droppedAt: stamp, dropId };
    });

    return {
        ledger: { ...ledger, updatedAt: stamp, envelopes },
        total,
        count,
        dropId
    };
}

export function ledgerTotals(ledger, rooms = []) {
    let outstanding = 0;
    let owing = 0;
    let cashInDrawer = 0;
    let openCount = 0;

    (ledger.envelopes || []).forEach((envelope) => {
        if (envelope.droppedAt) return;
        cashInDrawer += money(envelope.amount);
        if (envelope.amount > 0) openCount += 1;
    });

    rooms.forEach((room) => {
        const totals = folioTotals(getFolio(ledger, room.id));
        if (totals.balance > 0) {
            outstanding += totals.balance;
            owing += 1;
        }
    });

    return {
        outstanding: money(outstanding),
        owing,
        cashInDrawer: money(cashInDrawer),
        openEnvelopes: openCount
    };
}

export function collectedOn(ledger, day = new Date(), method = null) {
    const target = day.toDateString();
    let total = 0;
    Object.values(ledger.folios || {}).forEach((folio) => {
        folio.payments.forEach((payment) => {
            if (method && payment.method !== method) return;
            if (new Date(payment.at).toDateString() === target) total += money(payment.amount);
        });
    });
    return money(total);
}

// The most recent drawer drop, rebuilt from the envelopes it closed so the
// shift report can quote the batch id the cash was counted under.
export function lastDropBatch(ledger) {
    const dropped = (ledger.envelopes || []).filter(envelope => envelope.droppedAt);
    if (!dropped.length) return null;
    const latest = dropped.reduce((newest, envelope) => (envelope.droppedAt > newest.droppedAt ? envelope : newest));
    const batch = dropped.filter(envelope => envelope.dropId === latest.dropId);
    return {
        id: latest.dropId || 'DROP',
        at: latest.droppedAt,
        amount: money(batch.reduce((sum, envelope) => sum + money(envelope.amount), 0)),
        count: batch.filter(envelope => envelope.amount > 0).length
    };
}

// ---- Statement links -------------------------------------------------------
// The guest page is a static document, so the statement travels inside the URL
// (and its QR code) instead of needing a server session. A short checksum keeps
// a mistyped or truncated link from rendering garbage.

export function buildStatement({ roomId, room, folio, envelopeId = null, itemLimit = STATEMENT_ITEMS }) {
    const totals = folioTotals(folio);

    // Only the newest items ride in the link (and its QR), but the totals cover
    // the whole folio. The leftover count and subtotal travel with the statement
    // so the guest can always make the listed items add up to the amount due.
    const byNewest = (a, b) => b.at - a.at;
    const allCharges = [...folio.charges].sort(byNewest);
    const allPayments = [...folio.payments].sort(byNewest);
    const olderCharges = allCharges.slice(itemLimit);
    const olderPayments = allPayments.slice(itemLimit);
    const sum = (items) => money(items.reduce((total, item) => total + money(item.amount), 0));

    return {
        v: STATEMENT_VERSION,
        room: Number(roomId),
        type: room && room.type ? String(room.type) : '',
        guest: folio.guest || '',
        charged: totals.charged,
        paid: totals.paid,
        balance: totals.balance,
        issued: Date.now(),
        charges: allCharges
            .slice(0, itemLimit)
            .map(charge => ({ l: charge.label, a: money(charge.amount), t: charge.at })),
        payments: allPayments
            .slice(0, itemLimit)
            .map(payment => ({ a: money(payment.amount), m: payment.method, t: payment.at })),
        moreCharges: olderCharges.length ? { n: olderCharges.length, a: sum(olderCharges) } : null,
        morePayments: olderPayments.length ? { n: olderPayments.length, a: sum(olderPayments) } : null,
        envelope: envelopeId
    };
}

function checksum(text) {
    let hash = 2166136261;
    for (let i = 0; i < text.length; i += 1) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0).toString(36);
}

function toBase64Url(text) {
    const bytes = new TextEncoder().encode(text);
    let binary = '';
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(value) {
    const binary = atob(value.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
}

export function encodeStatement(statement) {
    const body = toBase64Url(JSON.stringify(statement));
    return `${body}.${checksum(body)}`;
}

export function decodeStatement(value) {
    if (!value || typeof value !== 'string') return null;
    const [body, signature] = value.split('.');
    if (!body || !signature || checksum(body) !== signature) return null;
    try {
        const parsed = JSON.parse(fromBase64Url(body));
        if (!parsed || typeof parsed !== 'object' || typeof parsed.room !== 'number') return null;
        return parsed;
    } catch (e) {
        return null;
    }
}

export function statementFromHash(hash = '') {
    const prefix = '#balance=';
    if (!hash || !hash.startsWith(prefix)) return null;
    return decodeStatement(hash.slice(prefix.length));
}

export function statementUrl(statement) {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}#balance=${encodeStatement(statement)}`;
}

