// Front-desk check-in: the stay quote, the readiness checklist, and the
// reservation record a walk-in or quick check-in creates.
//
// Privacy: the app runs in a browser on a public site and keeps its records
// on staff devices, so a full government ID number or date of birth is never
// stored. Staff look at the physical ID; the record keeps only the ID type,
// the last four characters, and that age was checked.
import { HOT_TOTAL_RATE, PERMANENT_RESIDENT_NIGHTS } from './taxService.js';

export const ID_TYPES = [
    { id: 'tx-dl', label: "Texas driver's license" },
    { id: 'state-id', label: 'State photo ID' },
    { id: 'passport', label: 'Passport' },
    { id: 'other', label: 'Other photo ID' }
];

export const PAYMENT_METHODS = [
    { id: 'card', label: 'Card' },
    { id: 'cash', label: 'Cash' },
    { id: 'prepaid', label: 'Prepaid on a booking site' }
];

const cents = (value) => Math.round(Number(value) * 100) / 100;

// Sage Rd suite rate plans (owner's rates, 2026-12-06). Nightly is $70 and
// can be changed at the desk; the longer plans are fixed prices for a fixed
// number of nights. Monthly is 30 nights, so it is also exempt from the 17%
// hotel tax. OYO garage rooms keep a plain nightly rate.
export const SAGE_NIGHTLY_RATE = 70;
export const SAGE_STAY_PLANS = [
    { id: 'nightly', label: 'Nightly', es: 'Por noche', nights: null, total: null },
    { id: 'weekly', label: 'Weekly', es: 'Semanal', nights: 7, total: 410 },
    { id: 'biweekly', label: 'Bi-weekly', es: 'Quincenal', nights: 14, total: 775 },
    { id: 'monthly', label: 'Monthly', es: 'Mensual', nights: 30, total: 1450 }
];

export function stayPlan(id) {
    const plan = SAGE_STAY_PLANS.find(p => p.id === id);
    return plan && plan.nights ? plan : null;
}

/** Local calendar date, YYYY-MM-DD. */
export function isoDate(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

export function checkOutDate(nights, from = new Date()) {
    const out = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    out.setDate(out.getDate() + Math.max(1, Math.floor(Number(nights) || 1)));
    return isoDate(out);
}

/**
 * Nights × rate, Houston hotel occupancy tax (17%), and the refundable hold.
 * Stays of 30+ nights are exempt from the tax; prepaid stays were already
 * charged by the booking site, so nothing is due at the desk.
 */
export function quoteStay({ nights, rate, deposit = 0, payment = 'card', plan = null }) {
    const fixed = stayPlan(plan);
    const n = fixed ? fixed.nights : Math.max(1, Math.floor(Number(nights) || 1));
    const roomTotal = fixed ? fixed.total : cents(n * Math.max(0, cents(rate || 0)));
    const r = fixed ? cents(fixed.total / fixed.nights) : Math.max(0, cents(rate || 0));
    const taxExempt = n >= PERMANENT_RESIDENT_NIGHTS;
    const tax = taxExempt ? 0 : cents(roomTotal * HOT_TOTAL_RATE);
    const total = cents(roomTotal + tax);
    const prepaid = payment === 'prepaid';
    return {
        plan: fixed ? fixed.id : null,
        planLabel: fixed ? fixed.label : null,
        nights: n,
        rate: r,
        roomTotal,
        tax,
        taxExempt,
        total,
        dueAtDesk: prepaid ? 0 : total,
        deposit: Math.max(0, cents(deposit || 0))
    };
}

/** Last four letters/digits of an ID, for the record. Never more. */
export function idLastFour(value) {
    const clean = String(value || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase();
    return clean.slice(-4);
}

/**
 * What must be true before keys are handed over. `full` adds the ID, age,
 * deposit and house-rules checks of a full verification.
 */
export function checkInChecklist({ room, guestName, full = false, idType, idLast4, idMatches, ageConfirmed, depositHeld, rulesAcknowledged }) {
    const items = [
        { id: 'suite', label: 'Suite inspected and ready', ok: room?.status === 'clean' },
        { id: 'guest', label: 'Guest name entered', ok: String(guestName || '').trim().length >= 2 }
    ];
    if (full) {
        items.push(
            { id: 'id', label: 'Photo ID checked against the guest', ok: Boolean(idType && idLast4 && String(idLast4).length === 4 && idMatches) },
            { id: 'age', label: 'Guest is 21 or older', ok: Boolean(ageConfirmed) },
            { id: 'deposit', label: 'Deposit hold taken', ok: Boolean(depositHeld) },
            { id: 'rules', label: 'Check-out time and house rules explained', ok: Boolean(rulesAcknowledged) }
        );
    }
    return { items, ready: items.every(item => item.ok) };
}

/** The reservation fields for createReservation, before it is checked in. */
export function walkInReservationFields({ room, guestName, phone = '', nights, rate, source = 'walk-in', payment = 'card', full = false, idType, idLast4, ageConfirmed, deposit = 0, keycards = 0, plan = null, vehicleNote = '' }, today = new Date()) {
    const parts = [];
    const fixed = stayPlan(plan);
    if (fixed) parts.push(`Plan: ${fixed.label} $${fixed.total}`);
    if (full && idType) {
        const label = (ID_TYPES.find(t => t.id === idType) || {}).label || 'Photo ID';
        parts.push(`ID: ${label} ••${idLastFour(idLast4)}`);
        if (ageConfirmed) parts.push('21+ checked');
    }
    const method = (PAYMENT_METHODS.find(p => p.id === payment) || {}).label;
    if (method) parts.push(`Pay: ${method}`);
    if (deposit > 0) parts.push(`Hold $${cents(deposit).toFixed(2)}`);
    if (keycards > 0) parts.push(`${keycards} key${keycards === 1 ? '' : 's'}`);
    // The car the guest parks on site (plate and a short description), for the
    // lot and the after-hours security sheet. Filled by the Desk Assistant.
    if (vehicleNote) parts.push(String(vehicleNote).slice(0, 48));
    return {
        roomId: room.id,
        guestName: String(guestName || '').trim().slice(0, 80),
        phone: String(phone || '').trim().slice(0, 32),
        checkIn: isoDate(today),
        checkOut: checkOutDate(nights, today),
        rate: cents(rate || 0),
        source,
        channel: 'staff',
        notes: parts.join(' · ').slice(0, 200)
    };
}
