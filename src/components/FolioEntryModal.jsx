import React, { useEffect, useMemo, useState } from 'react';
import { folioTotals, money, openEnvelope } from '../services/folioService';

const FIELD = 'w-full rounded-md border border-white/[0.1] bg-white/[0.04] p-2.5 text-xs font-semibold text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-brand-500/50 focus:bg-white/[0.06] focus:ring-2 focus:ring-brand-500/20 [&_option]:bg-shell-850 [&_option]:text-slate-100';
const LABEL = 'mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';

const CHARGE_KINDS = [
    'Nightly rate',
    'Weekly rent',
    'Early check-in',
    'Late checkout',
    'Damage / incidental',
    'Parking',
    'Pet fee',
    'Other'
];

export default function FolioEntryModal({
    isOpen,
    mode = 'charge',
    room,
    folio,
    ledger,
    onClose,
    onSubmit
}) {
    const [amount, setAmount] = useState('');
    const [kind, setKind] = useState(CHARGE_KINDS[0]);
    const [method, setMethod] = useState('cash');
    const [guest, setGuest] = useState('');
    const [note, setNote] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        setAmount('');
        setKind(CHARGE_KINDS[0]);
        setMethod('cash');
        setGuest(folio?.guest || '');
        setNote('');
        setError('');
        // Reset only when the dialog opens, so typing is never interrupted.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, room?.id, mode]);

    const totals = useMemo(() => folioTotals(folio || { charges: [], payments: [] }), [folio]);
    const envelope = room ? openEnvelope(ledger, room.id) : null;

    if (!isOpen || !room) return null;

    const isPayment = mode === 'payment';

    const handleSubmit = (event) => {
        event.preventDefault();
        const value = money(amount);
        if (!(value > 0)) {
            setError('Enter an amount greater than zero.');
            return;
        }
        if (value > 100000) {
            setError('That amount looks too large — check the figure.');
            return;
        }
        onSubmit({
            label: kind,
            amount: value,
            method,
            guest: guest.trim(),
            note: note.trim()
        });
        onClose();
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="folio-entry-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
        >
            <div className="animate-scaleIn max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl border border-white/[0.08] bg-shell-850 p-6 shadow-rail">
                <div className="flex items-start justify-between gap-3 border-b border-white/[0.07] pb-3">
                    <div className="flex items-start gap-3">
                        <div className={`flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border text-lg ${
                            isPayment
                                ? 'border-emerald-400/20 bg-emerald-500/15 text-emerald-300'
                                : 'border-white/[0.08] bg-white/[0.06] text-brand-300'
                        }`}>
                            <i className={`fa-solid ${isPayment ? 'fa-money-bill-wave' : 'fa-file-invoice-dollar'}`} aria-hidden="true"></i>
                        </div>
                        <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                                Suite {room.id} · {isPayment ? 'record payment' : 'post charge'}
                            </p>
                            <h3 id="folio-entry-title" className="mt-1 font-display text-[21px] leading-none text-white">
                                {isPayment ? 'Money taken' : 'Amount due'}
                            </h3>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close folio entry"
                        className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.07] hover:text-white"
                    >
                        <i className="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div className="flex items-center justify-between rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2 text-[11px] font-semibold text-slate-300">
                    <span>Current balance</span>
                    <span className={`tabular-nums ${totals.balance > 0 ? 'text-rose-200' : 'text-emerald-200'}`}>
                        ${money(totals.balance).toFixed(2)}
                    </span>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                    {error && (
                        <div className="flex items-center gap-2 rounded-md border border-rose-400/30 bg-rose-500/10 p-2.5 text-[11px] font-semibold text-rose-200">
                            <i className="fa-solid fa-triangle-exclamation" aria-hidden="true"></i>
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label htmlFor="folio-amount" className={LABEL}>Amount (USD)</label>
                            <input
                                id="folio-amount"
                                type="number"
                                inputMode="decimal"
                                min="0"
                                step="0.01"
                                value={amount}
                                onChange={(event) => { setAmount(event.target.value); setError(''); }}
                                placeholder="0.00"
                                className={`${FIELD} text-base tabular-nums`}
                                autoFocus
                            />
                        </div>
                        <div>
                            <label htmlFor="folio-guest" className={LABEL}>Guest name</label>
                            <input
                                id="folio-guest"
                                type="text"
                                value={guest}
                                onChange={(event) => setGuest(event.target.value)}
                                placeholder="Optional"
                                className={FIELD}
                            />
                        </div>
                    </div>

                    {isPayment ? (
                        <div>
                            <span className={LABEL}>How was it paid</span>
                            <div className="grid grid-cols-2 gap-2">
                                <button
                                    type="button"
                                    aria-pressed={method === 'cash'}
                                    onClick={() => setMethod('cash')}
                                    className={`flex cursor-pointer flex-col items-start rounded-lg border p-3 text-left text-xs font-bold transition ${
                                        method === 'cash'
                                            ? 'border-amber-400/60 bg-amber-500/15 text-amber-100'
                                            : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:bg-white/[0.07]'
                                    }`}
                                >
                                    <span className="flex items-center gap-1.5">
                                        <i className="fa-solid fa-money-bill-wave text-[11px]" aria-hidden="true"></i>
                                        Cash
                                    </span>
                                    <span className={`mt-0.5 text-[10px] font-medium ${method === 'cash' ? 'text-amber-200/80' : 'text-slate-500'}`}>
                                        {envelope ? `into ${envelope.id}` : 'opens a new envelope'}
                                    </span>
                                </button>
                                <button
                                    type="button"
                                    aria-pressed={method === 'card'}
                                    onClick={() => setMethod('card')}
                                    className={`flex cursor-pointer flex-col items-start rounded-lg border p-3 text-left text-xs font-bold transition ${
                                        method === 'card'
                                            ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                                            : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:bg-white/[0.07]'
                                    }`}
                                >
                                    <span className="flex items-center gap-1.5">
                                        <i className="fa-solid fa-credit-card text-[11px]" aria-hidden="true"></i>
                                        Card
                                    </span>
                                    <span className={`mt-0.5 text-[10px] font-medium ${method === 'card' ? 'text-sky-200/80' : 'text-slate-500'}`}>
                                        no envelope
                                    </span>
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div>
                            <label htmlFor="folio-kind" className={LABEL}>Reason</label>
                            <select
                                id="folio-kind"
                                value={kind}
                                onChange={(event) => setKind(event.target.value)}
                                className={FIELD}
                            >
                                {CHARGE_KINDS.map((option) => (
                                    <option key={option} value={option}>{option}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    <div>
                        <label htmlFor="folio-note" className={LABEL}>Note (optional)</label>
                        <input
                            id="folio-note"
                            type="text"
                            value={note}
                            onChange={(event) => setNote(event.target.value)}
                            placeholder={isPayment ? 'e.g. week of Nov 30, receipt 0042' : 'e.g. two nights, late checkout'}
                            className={FIELD}
                        />
                    </div>

                    <div className="flex justify-end gap-2 border-t border-white/[0.07] pt-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="cursor-pointer rounded-md px-3.5 py-2 text-[11px] font-semibold text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className={`flex cursor-pointer items-center gap-1.5 rounded-md px-4 py-2 text-[11px] font-semibold text-white shadow-sm transition active:scale-[0.98] ${
                                isPayment ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-brand-600 hover:bg-brand-500'
                            }`}
                        >
                            <i className={`fa-solid ${isPayment ? 'fa-check' : 'fa-plus'}`} aria-hidden="true"></i>
                            <span>{isPayment ? 'Record payment' : 'Post charge'}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
