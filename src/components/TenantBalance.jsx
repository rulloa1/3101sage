import React from 'react';
import BrandMark from './BrandMark';
import { OYO_LOGO, PROPERTY, LOCATION_LINE, BRAND } from '../constants/brand';

function dollars(value) {
    const amount = Number(value) || 0;
    return amount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function when(timestamp) {
    const date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

// The page a guest opens from the QR code or the texted link. It is a snapshot
// taken when the desk shared it, not a live account, and it never exposes other
// suites or the property's wider cash position.
export default function TenantBalance({ statement, children, portal = false }) {
    if (!statement) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-shell-950 px-4 py-10">
                <div className="w-full max-w-sm rounded-2xl border border-fg/[0.08] bg-shell-850 p-6 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-rose-400/25 bg-rose-500/10 text-rose-300">
                        <i className="fa-solid fa-link-slash" aria-hidden="true"></i>
                    </div>
                    <h1 className="mt-3 font-display text-[21px] text-fg">This link is not valid</h1>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-fg-muted">
                        The statement link looks incomplete or was copied wrong. Ask the front desk to show the QR code again.
                    </p>
                    <p className="mt-4 text-[11px] font-semibold text-fg-subtle">Front desk · {PROPERTY.deskPhone}</p>
                </div>
            </main>
        );
    }

    const balance = Number(statement.balance) || 0;
    const settled = balance <= 0;
    const credits = balance < 0;
    const charges = Array.isArray(statement.charges) ? statement.charges : [];
    const payments = Array.isArray(statement.payments) ? statement.payments : [];

    return (
        <main className="min-h-screen bg-shell-950 px-4 py-6 text-fg-2">
            <div className="mx-auto w-full max-w-sm space-y-3">
                {import.meta.env.VITE_DEMO && (
                    <a href="#" className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-amber-400/30 bg-amber-500/10 px-3 text-[12px] font-semibold text-amber-200">
                        <i className="fa-solid fa-arrow-left" aria-hidden="true"></i>
                        Demo: back to front desk (this is what the guest sees on their phone)
                    </a>
                )}
                <header className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1.5">
                        <BrandMark className="h-full w-full" />
                    </span>
                    <div className="min-w-0">
                        <p className="text-[12.5px] font-extrabold leading-snug text-fg">{PROPERTY.name}</p>
                        <p className="truncate text-[10.5px] font-medium text-fg-muted">{LOCATION_LINE}</p>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">
                            Balance statement · {BRAND.name}
                        </p>
                    </div>
                </header>

                <section className={`rounded-2xl border p-5 ${
                    settled
                        ? 'border-emerald-400/25 bg-emerald-500/[0.08]'
                        : 'border-brand-500/30 bg-brand-600/[0.10]'
                }`}>
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-fg-muted">
                        {settled ? (credits ? 'Credit on account' : 'Nothing due') : 'Amount due now'}
                    </p>
                    <p className={`mt-1 font-display text-[40px] leading-none tabular-nums ${settled ? 'text-emerald-200' : 'text-fg'}`}>
                        ${dollars(Math.abs(balance))}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11.5px] font-semibold">
                        <span className="rounded-md border border-fg/15 bg-fg/[0.06] px-2 py-1 text-fg">
                            Suite {statement.room}
                        </span>
                        {statement.type ? <span className="text-fg-muted">{statement.type}</span> : null}
                        {statement.guest ? <span className="text-fg-3">{statement.guest}</span> : null}
                    </div>
                    <p className="mt-3 flex items-center gap-1.5 text-[10.5px] font-medium text-fg-muted">
                        <i className={`fa-solid ${settled ? 'fa-circle-check text-emerald-400' : 'fa-clock text-amber-400'}`} aria-hidden="true"></i>
                        {settled ? 'Paid in full — thank you' : 'Pay at the front desk, cash or card'}
                    </p>
                </section>

                <section className="rounded-2xl border border-fg/[0.08] bg-shell-850 p-4">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-fg-muted">
                        <span>Charges</span>
                        <span className="tabular-nums text-fg-2">${dollars(statement.charged)}</span>
                    </div>
                    <ul className="mt-2 space-y-1.5">
                        {charges.length === 0 ? (
                            <li className="text-[11.5px] text-fg-subtle">No charges on this folio.</li>
                        ) : charges.map((charge, index) => (
                            <li key={`c${index}`} className="flex items-baseline justify-between gap-3 text-[11.5px]">
                                <span className="min-w-0 truncate text-fg-3">
                                    {charge.l}
                                    <span className="ml-1.5 text-[10px] text-slate-600">· {when(charge.t)}</span>
                                </span>
                                <span className="shrink-0 font-semibold tabular-nums text-fg-2">${dollars(charge.a)}</span>
                            </li>
                        ))}
                        {statement.moreCharges && statement.moreCharges.n > 0 && (
                            <li className="flex items-baseline justify-between gap-3 border-t border-dashed border-fg/[0.08] pt-1.5 text-[11px] text-fg-muted">
                                <span>
                                    + {statement.moreCharges.n} earlier charge{statement.moreCharges.n === 1 ? '' : 's'}
                                </span>
                                <span className="shrink-0 font-semibold tabular-nums text-fg-3">${dollars(statement.moreCharges.a)}</span>
                            </li>
                        )}
                    </ul>

                    <div className="mt-3 border-t border-fg/[0.07] pt-3">
                        <div className="flex items-center justify-between text-[11px] font-semibold text-fg-muted">
                            <span>Payments received</span>
                            <span className="tabular-nums text-emerald-300">${dollars(statement.paid)}</span>
                        </div>
                        <ul className="mt-2 space-y-1.5">
                            {payments.length === 0 ? (
                                <li className="text-[11.5px] text-fg-subtle">No payments recorded yet.</li>
                            ) : payments.map((payment, index) => (
                                <li key={`p${index}`} className="flex items-baseline justify-between gap-3 text-[11.5px]">
                                    <span className="min-w-0 truncate text-fg-3">
                                        {payment.m === 'card' ? 'Card' : 'Cash'}
                                        <span className="ml-1.5 text-[10px] text-slate-600">· {when(payment.t)}</span>
                                    </span>
                                    <span className="shrink-0 font-semibold tabular-nums text-emerald-200">−${dollars(payment.a)}</span>
                                </li>
                            ))}
                            {statement.morePayments && statement.morePayments.n > 0 && (
                                <li className="flex items-baseline justify-between gap-3 border-t border-dashed border-fg/[0.08] pt-1.5 text-[11px] text-fg-muted">
                                    <span>
                                        + {statement.morePayments.n} earlier payment{statement.morePayments.n === 1 ? '' : 's'}
                                    </span>
                                    <span className="shrink-0 font-semibold tabular-nums text-emerald-300/80">−${dollars(statement.morePayments.a)}</span>
                                </li>
                            )}
                        </ul>
                    </div>
                </section>

                {children}

                <footer className="rounded-2xl border border-fg/[0.06] bg-shell-900 p-4">
                    <p className="text-[10.5px] leading-relaxed text-fg-subtle">
                        Statement taken {new Date(statement.issued).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}.
                        {portal ? 'The front office publishes updates to this balance.' : 'Ask the front desk for an updated copy.'}
                    </p>
                    <a
                        href={`tel:${PROPERTY.deskPhone.replace(/[^\d+]/g, '')}`}
                        className="mt-3 flex items-center justify-center gap-2 rounded-lg bg-fg/[0.06] px-3 py-2.5 text-[12px] font-semibold text-fg transition hover:bg-fg/[0.1]"
                    >
                        <i className="fa-solid fa-phone text-[11px]" aria-hidden="true"></i>
                        Call the front desk · {PROPERTY.deskPhone}
                    </a>
                </footer>
            </div>
        </main>
    );
}

