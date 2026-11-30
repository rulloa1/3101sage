import React, { useMemo, useState } from 'react';
import {
    collectedOn,
    folioTotals,
    getFolio,
    ledgerTotals,
    money,
    openEnvelope
} from '../services/folioService';

function dollars(value) {
    return money(value).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

const KPI = 'rounded-xl border border-white/[0.07] bg-shell-850 px-4 py-3';
const ACTION = 'flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md px-2 py-2 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40';

export default function CashLedgerView({
    rooms,
    ledger,
    onAddCharge,
    onAddPayment,
    onOpenStatement,
    onDropCash
}) {
    const [query, setQuery] = useState('');
    const [onlyDue, setOnlyDue] = useState(true);

    const totals = useMemo(() => ledgerTotals(ledger, rooms), [ledger, rooms]);
    const collectedToday = useMemo(() => collectedOn(ledger), [ledger]);

    const rows = useMemo(() => {
        const search = query.trim().toLowerCase();
        return rooms
            .map((room) => {
                const folio = getFolio(ledger, room.id);
                const envelope = openEnvelope(ledger, room.id);
                return { room, folio, envelope, totals: folioTotals(folio) };
            })
            .filter(({ room, folio, totals: rowTotals }) => {
                if (onlyDue && rowTotals.balance <= 0) return false;
                if (!search) return true;
                return (
                    String(room.id).includes(search) ||
                    room.type.toLowerCase().includes(search) ||
                    (folio.guest || '').toLowerCase().includes(search)
                );
            })
            .sort((a, b) => {
                if (b.totals.balance !== a.totals.balance) return b.totals.balance - a.totals.balance;
                const activity = (row) => row.folio.charges.length + row.folio.payments.length;
                if (activity(b) !== activity(a)) return activity(b) - activity(a);
                return a.room.id - b.room.id;
            });
    }, [rooms, ledger, query, onlyDue]);

    return (
        <section className="space-y-3.5" aria-label="Cash and folios">
            <header className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">Front desk cash</p>
                    <h2 className="mt-1 font-display text-[24px] leading-none text-white">Dues &amp; envelopes</h2>
                    <p className="mt-1.5 text-[11.5px] font-medium text-slate-400">
                        Every suite keeps its own envelope. Cash lands in the envelope, card payments do not.
                    </p>
                </div>
                <button
                    type="button"
                    onClick={onDropCash}
                    disabled={totals.openEnvelopes === 0}
                    className="flex cursor-pointer items-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-[11.5px] font-bold text-[#231500] transition hover:bg-amber-400 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                    <i className="fa-solid fa-money-bill-transfer" aria-hidden="true"></i>
                    Drop cash to safe
                </button>
            </header>

            <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-500">Outstanding dues</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-white">${dollars(totals.outstanding)}</p>
                    <p className="mt-1 text-[10.5px] font-medium text-slate-500">{totals.owing} suite{totals.owing === 1 ? '' : 's'} owing</p>
                </div>
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-500">Cash in drawer</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-amber-300">${dollars(totals.cashInDrawer)}</p>
                    <p className="mt-1 text-[10.5px] font-medium text-slate-500">{totals.openEnvelopes} open envelope{totals.openEnvelopes === 1 ? '' : 's'}</p>
                </div>
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-500">Collected today</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-emerald-300">${dollars(collectedToday)}</p>
                    <p className="mt-1 text-[10.5px] font-medium text-slate-500">Cash and card combined</p>
                </div>
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-500">Folios open</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-white">
                        {Object.keys(ledger.folios || {}).filter((key) => {
                            const folio = ledger.folios[key];
                            return (folio.charges.length || folio.payments.length);
                        }).length}
                    </p>
                    <p className="mt-1 text-[10.5px] font-medium text-slate-500">Any suite carrying a balance or history</p>
                </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 rounded-xl border border-white/[0.07] bg-shell-850 p-2.5">
                <div className="relative min-w-[180px] flex-1">
                    <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[10px] text-slate-500" aria-hidden="true"></i>
                    <input
                        type="search"
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder="Suite, guest or room type"
                        aria-label="Search folios"
                        className="w-full rounded-lg border border-white/[0.08] bg-white/[0.04] py-2 pl-8 pr-3 text-[12px] font-medium text-slate-100 placeholder:text-slate-500 focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    />
                </div>
                <button
                    type="button"
                    onClick={() => setOnlyDue((prev) => !prev)}
                    aria-pressed={onlyDue}
                    className={`flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[11.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 ${
                        onlyDue
                            ? 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                            : 'border-white/[0.08] bg-white/[0.03] text-slate-300 hover:bg-white/[0.06]'
                    }`}
                >
                    <i className="fa-solid fa-filter text-[10px]" aria-hidden="true"></i>
                    Only suites owing
                </button>
                <span className="ml-auto text-[10.5px] font-semibold uppercase tracking-[0.12em] text-slate-500">
                    {rows.length} of {rooms.length} suites
                </span>
            </div>

            {rows.length === 0 ? (
                <div className="rounded-xl border border-dashed border-white/15 bg-shell-850 px-6 py-12 text-center">
                    <p className="text-[13px] font-bold text-white">No folios match</p>
                    <p className="mx-auto mt-1 max-w-sm text-[11.5px] text-slate-400">
                        Clear the filter, or post a charge on a suite to start a folio.
                    </p>
                </div>
            ) : (
                <div className="grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
                    {rows.map(({ room, folio, envelope, totals: rowTotals }) => {
                        const owing = rowTotals.balance > 0;
                        const overpaid = rowTotals.balance < 0;
                        const untouched = rowTotals.charged === 0 && rowTotals.paid === 0;
                        return (
                            <article key={room.id} className="flex flex-col gap-3 rounded-xl border border-white/[0.07] bg-shell-850 p-3.5">
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-500">Suite</p>
                                        <p className="font-display text-[24px] leading-none text-white">{room.id}</p>
                                        <p className="mt-1 truncate text-[11px] font-medium text-slate-400">
                                            {folio.guest || <span className="text-slate-600">No guest on folio</span>}
                                        </p>
                                    </div>
                                    <span
                                        className={`shrink-0 rounded-md border px-2 py-1 text-[10.5px] font-bold tabular-nums ${
                                            untouched
                                                ? 'border-white/[0.08] bg-white/[0.04] text-slate-500'
                                                : owing
                                                    ? 'border-rose-400/30 bg-rose-500/15 text-rose-200'
                                                    : overpaid
                                                        ? 'border-sky-400/30 bg-sky-500/15 text-sky-200'
                                                        : 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
                                        }`}
                                    >
                                        {untouched
                                            ? 'No charges'
                                            : owing
                                                ? `$${dollars(rowTotals.balance)} due`
                                                : overpaid
                                                    ? `$${dollars(Math.abs(rowTotals.balance))} credit`
                                                    : 'Paid in full'}
                                    </span>
                                </div>

                                <dl className="grid grid-cols-3 gap-2 rounded-lg bg-white/[0.03] px-2.5 py-2">
                                    <div>
                                        <dt className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">Charged</dt>
                                        <dd className="mt-0.5 text-[12px] font-semibold tabular-nums text-slate-200">${dollars(rowTotals.charged)}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">Paid</dt>
                                        <dd className="mt-0.5 text-[12px] font-semibold tabular-nums text-slate-200">${dollars(rowTotals.paid)}</dd>
                                    </div>
                                    <div>
                                        <dt className="text-[9px] font-bold uppercase tracking-[0.12em] text-slate-500">Envelope</dt>
                                        <dd className="mt-0.5 truncate text-[12px] font-semibold tabular-nums text-amber-200">
                                            {envelope && envelope.amount > 0 ? `$${dollars(envelope.amount)}` : '—'}
                                        </dd>
                                    </div>
                                </dl>

                                <p className="flex items-center gap-1.5 truncate text-[10.5px] font-medium text-slate-500">
                                    <i className="fa-solid fa-envelope text-[10px] text-amber-400/70" aria-hidden="true"></i>
                                    {envelope
                                        ? <span className="truncate">{envelope.id} · collected {new Date(envelope.openedAt).toLocaleDateString()}</span>
                                        : <span>No cash envelope open</span>}
                                </p>

                                <div className="mt-auto flex gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => onAddCharge(room.id)}
                                        className={`${ACTION} border border-white/[0.1] bg-white/[0.05] text-slate-200 hover:bg-white/[0.09]`}
                                    >
                                        <i className="fa-solid fa-plus text-[10px]" aria-hidden="true"></i>
                                        Charge
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onAddPayment(room.id)}
                                        className={`${ACTION} bg-emerald-600 text-white hover:bg-emerald-500`}
                                    >
                                        <i className="fa-solid fa-money-bill-wave text-[10px]" aria-hidden="true"></i>
                                        Taken
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => onOpenStatement(room.id)}
                                        className={`${ACTION} bg-brand-600 text-white hover:bg-brand-500`}
                                        title="Show this balance on the guest's phone"
                                    >
                                        <i className="fa-solid fa-qrcode text-[10px]" aria-hidden="true"></i>
                                        Statement
                                    </button>
                                </div>
                            </article>
                        );
                    })}
                </div>
            )}
        </section>
    );
}
