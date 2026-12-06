import React, { useMemo, useState } from 'react';
import { hotReport, hotReportCsv, HOT_TOTAL_RATE, PERMANENT_RESIDENT_NIGHTS } from '../services/taxService';
import { cashDropRows, cardDayRows } from '../services/depositService';
import { SOURCE_LABELS } from '../services/reservationService';

const CARD = 'rounded-xl border border-fg/[0.07] bg-shell-850 p-4';
const TH = 'px-3 py-2 text-[9.5px] font-semibold uppercase tracking-[0.14em] text-fg-subtle';
const TD = 'px-3 py-2 tabular-nums';
const FIELD = 'rounded-md border border-fg/[0.1] bg-fg/[0.04] p-1.5 text-xs text-fg-2 outline-none focus:border-brand-500/50';
const usd = v => `$${(Number(v) || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

function lastMonth() {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function download(name, text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function Variance({ value }) {
    if (value == null) return <span className="text-fg-subtle">—</span>;
    if (Math.abs(value) < 0.01) return <span className="font-bold text-emerald-300">Matches</span>;
    return <span className="font-bold text-rose-400">{value > 0 ? '+' : ''}{usd(value)}</span>;
}

function DepositInput({ row, onSave }) {
    const [amount, setAmount] = useState(row.deposited ?? '');
    const [ref, setRef] = useState(row.ref || '');
    return (
        <span className="inline-flex items-center gap-1.5">
            <input type="number" step="0.01" min="0" value={amount} onChange={e => setAmount(e.target.value)} placeholder="Deposited $" className={`${FIELD} w-28`} />
            <input value={ref} onChange={e => setRef(e.target.value)} placeholder="Slip / batch #" className={`${FIELD} w-28`} />
            <button type="button" onClick={() => onSave(amount, ref)} className="cursor-pointer rounded-md bg-fg/[0.08] px-2.5 py-1.5 text-[10.5px] font-bold text-fg hover:bg-fg/[0.14]">Save</button>
        </span>
    );
}

export default function ReportsView({ reservations, ledger, deposits, onRecordDeposit }) {
    const [month, setMonth] = useState(lastMonth);
    const report = useMemo(() => hotReport(reservations, month), [reservations, month]);
    const drops = useMemo(() => cashDropRows(ledger, deposits), [ledger, deposits]);
    const cardDays = useMemo(() => cardDayRows(ledger, deposits), [ledger, deposits]);

    return (
        <section className="space-y-4" aria-label="Reports">
            <header>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-subtle">Taxes and bank reconciliation</p>
                <h2 className="mt-1 font-display text-[26px] leading-none text-fg">Reports</h2>
            </header>

            <div className={CARD}>
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h3 className="text-[14px] font-bold text-fg">Hotel occupancy tax · {(HOT_TOTAL_RATE * 100).toFixed(0)}% Houston</h3>
                        <p className="mt-1 max-w-2xl text-[11px] text-fg-muted">
                            Built from reservations (nights in the month × nightly rate). Stays of {PERMANENT_RESIDENT_NIGHTS}+ nights are marked exempt as permanent residents.
                            Check booking-site reservations where the site already collected and remitted tax, and add any kept cancellation fees, before filing. Confirm each agency's due date (Texas monthly filers: the 20th of the following month).
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <input type="month" value={month} onChange={e => setMonth(e.target.value)} className={FIELD} aria-label="Report month" />
                        <button type="button" onClick={() => download(`hot-report-${month}.csv`, hotReportCsv(report))}
                            className="cursor-pointer rounded-md bg-brand-600 px-3 py-2 text-[11px] font-bold text-white hover:bg-brand-500">
                            <i className="fa-solid fa-download mr-1.5" aria-hidden="true"></i>CSV for bookkeeper
                        </button>
                    </div>
                </div>

                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    <table className="w-full text-[12px]">
                        <tbody>
                            <tr><td className={`${TD} text-fg-3`}>Room nights</td><td className={`${TD} text-right text-fg`}>{report.roomNights}</td></tr>
                            <tr><td className={`${TD} text-fg-3`}>Gross room revenue</td><td className={`${TD} text-right text-fg`}>{usd(report.gross)}</td></tr>
                            <tr><td className={`${TD} text-fg-3`}>Exempt (30+ night stays)</td><td className={`${TD} text-right text-fg`}>−{usd(report.exemptRevenue)}</td></tr>
                            <tr className="border-t border-fg/[0.08]"><td className={`${TD} font-bold text-fg`}>Taxable revenue</td><td className={`${TD} text-right font-bold text-fg`}>{usd(report.taxable)}</td></tr>
                            {report.taxes.map(t => (
                                <tr key={t.key}><td className={`${TD} text-fg-3`}>{t.label} ({(t.rate * 100).toFixed(0)}%)</td><td className={`${TD} text-right text-fg`}>{usd(t.amount)}</td></tr>
                            ))}
                            <tr className="border-t border-fg/[0.08]"><td className={`${TD} font-bold text-fg`}>Total tax due</td><td className={`${TD} text-right font-bold text-amber-300`}>{usd(report.totalTax)}</td></tr>
                        </tbody>
                    </table>
                    <table className="w-full text-[12px]">
                        <thead><tr><th className={`${TH} text-left`}>Source</th><th className={`${TH} text-right`}>Nights</th><th className={`${TH} text-right`}>Revenue</th><th className={`${TH} text-right`}>Taxable</th></tr></thead>
                        <tbody>
                            {Object.keys(report.bySource).length === 0 && <tr><td colSpan={4} className={`${TD} text-center text-fg-muted`}>No stays in this month.</td></tr>}
                            {Object.entries(report.bySource).map(([src, b]) => (
                                <tr key={src} className="border-t border-fg/[0.06]">
                                    <td className={`${TD} text-fg-2`}>{SOURCE_LABELS[src] || src}</td>
                                    <td className={`${TD} text-right text-fg-3`}>{b.nights}</td>
                                    <td className={`${TD} text-right text-fg-3`}>{usd(b.revenue)}</td>
                                    <td className={`${TD} text-right text-fg`}>{usd(b.taxable)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className={CARD}>
                <h3 className="text-[14px] font-bold text-fg">Cash drops vs bank deposits</h3>
                <p className="mt-1 text-[11px] text-fg-muted">Each drawer drop should go to the bank as one deposit. Enter the deposit slip amount; any difference shows in red.</p>
                <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-[12px]">
                        <thead><tr><th className={TH}>Drop</th><th className={TH}>Dropped</th><th className={`${TH} text-right`}>Expected</th><th className={TH}>Bank deposit</th><th className={TH}>Difference</th></tr></thead>
                        <tbody>
                            {drops.length === 0 && <tr><td colSpan={5} className={`${TD} text-center text-fg-muted`}>No cash drops yet. Drops are made from Cash &amp; Folios.</td></tr>}
                            {drops.map(row => (
                                <tr key={row.id} className="border-t border-fg/[0.06]">
                                    <td className={`${TD} font-semibold text-fg-2`}>{row.id}</td>
                                    <td className={`${TD} text-fg-3`}>{new Date(row.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · {row.envelopes} env.</td>
                                    <td className={`${TD} text-right text-fg`}>{usd(row.expected)}</td>
                                    <td className={TD}><DepositInput row={row} onSave={(amount, ref) => onRecordDeposit('cash', row.id, amount, ref)} /></td>
                                    <td className={TD}><Variance value={row.variance} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>

            <div className={CARD}>
                <h3 className="text-[14px] font-bold text-fg">Card payments vs processor settlements</h3>
                <p className="mt-1 text-[11px] text-fg-muted">Card payments posted to folios each day, against the amount the card processor settled for that day (before processing fees).</p>
                <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-[12px]">
                        <thead><tr><th className={TH}>Day</th><th className={`${TH} text-right`}>Card payments</th><th className={TH}>Settled</th><th className={TH}>Difference</th></tr></thead>
                        <tbody>
                            {cardDays.length === 0 && <tr><td colSpan={4} className={`${TD} text-center text-fg-muted`}>No card payments posted yet.</td></tr>}
                            {cardDays.map(row => (
                                <tr key={row.day} className="border-t border-fg/[0.06]">
                                    <td className={`${TD} font-semibold text-fg-2`}>{row.day}</td>
                                    <td className={`${TD} text-right text-fg`}>{usd(row.expected)}</td>
                                    <td className={TD}><DepositInput row={row} onSave={(amount, ref) => onRecordDeposit('card', row.day, amount, ref)} /></td>
                                    <td className={TD}><Variance value={row.variance} /></td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </section>
    );
}
