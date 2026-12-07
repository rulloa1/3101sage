// BANK DEPOSIT RECONCILIATION
// Cash: each drawer drop (a batch of envelopes) should match one bank deposit.
// Card: each day's card payments should match what the processor settles.
// Differences are flagged so missing cash or a failed settlement is caught the
// same week, not at month end. Stored on the bookkeeper's device.

import { money } from './folioService.js';

const STORAGE_KEY = 'sage_deposits_v1';

export function loadDeposits() {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        return {
            cash: raw && typeof raw.cash === 'object' && raw.cash ? raw.cash : {},
            card: raw && typeof raw.card === 'object' && raw.card ? raw.card : {}
        };
    } catch (e) {
        return { cash: {}, card: {} };
    }
}

export function saveDeposits(deposits) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(deposits)); } catch (e) {}
}

// kind 'cash' is keyed by drop id, 'card' by local date (YYYY-MM-DD).
export function recordDeposit(deposits, kind, key, { amount, ref = '' }) {
    const value = money(amount);
    const next = { ...deposits, [kind]: { ...deposits[kind] } };
    if (amount === '' || amount == null) delete next[kind][key];
    else next[kind][key] = { amount: value, ref: String(ref).slice(0, 40), at: Date.now() };
    return next;
}

function localDay(ts) {
    const d = new Date(ts);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function cashDropRows(ledger, deposits) {
    const batches = {};
    (ledger.envelopes || []).forEach((e) => {
        if (!e.droppedAt) return;
        const id = e.dropId || 'DROP';
        const b = batches[id] || (batches[id] = { id, at: e.droppedAt, expected: 0, envelopes: 0 });
        b.expected = money(b.expected + e.amount);
        if (e.amount > 0) b.envelopes += 1;
    });
    return Object.values(batches)
        .sort((a, b) => b.at - a.at)
        .map((b) => {
            const dep = deposits.cash[b.id];
            return { ...b, deposited: dep ? dep.amount : null, ref: dep ? dep.ref : '', variance: dep ? money(dep.amount - b.expected) : null };
        });
}

export function cardDayRows(ledger, deposits, days = 14) {
    const byDay = {};
    Object.values(ledger.folios || {}).forEach((folio) => {
        folio.payments.forEach((p) => {
            if (p.method !== 'card') return;
            const day = localDay(p.at);
            byDay[day] = money((byDay[day] || 0) + p.amount);
        });
    });
    const keys = new Set([...Object.keys(byDay), ...Object.keys(deposits.card)]);
    return [...keys]
        .sort((a, b) => b.localeCompare(a))
        .slice(0, days)
        .map((day) => {
            const dep = deposits.card[day];
            const expected = byDay[day] || 0;
            return { day, expected, deposited: dep ? dep.amount : null, ref: dep ? dep.ref : '', variance: dep ? money(dep.amount - expected) : null };
        });
}
