import React, { useMemo, useState } from 'react';
import { PRIORITIES, OVERDUE_HOURS, isOverdue, ticketStats, ticketStatus } from '../services/maintenanceService';

const KPI = 'rounded-xl border border-fg/[0.07] bg-shell-850 px-4 py-3';
const FIELD = 'rounded-md border border-fg/[0.1] bg-fg/[0.04] p-2.5 text-xs font-medium text-fg-2 placeholder:text-fg-subtle outline-none focus:border-brand-500/50 [&_option]:bg-shell-850';
const BTN = 'cursor-pointer rounded-md px-2.5 py-1.5 text-[10.5px] font-bold transition active:scale-[0.98]';

function ago(ts, now) {
    const min = Math.max(0, Math.round((now - ts) / 60000));
    if (min < 60) return `${min}m`;
    const h = Math.floor(min / 60);
    return h < 48 ? `${h}h ${min % 60}m` : `${Math.floor(h / 24)}d ${h % 24}h`;
}

function duration(a, b) {
    if (!a || !b) return '—';
    return ago(a, b);
}

export default function MaintenanceView({ rooms, tickets, onOpen, onDispatch, onResolve }) {
    const now = Date.now();
    const stats = useMemo(() => ticketStats(tickets, now), [tickets, now]);
    const [roomId, setRoomId] = useState('');
    const [issue, setIssue] = useState('');
    const [priority, setPriority] = useState('normal');
    const [show, setShow] = useState('open');
    const [resolving, setResolving] = useState(null);
    const [resolution, setResolution] = useState('');
    const [cost, setCost] = useState('');

    const list = tickets
        .filter(t => (show === 'open' ? !t.resolvedAt : Boolean(t.resolvedAt)))
        .sort((a, b) => (show === 'open'
            ? (Number(isOverdue(b, now)) - Number(isOverdue(a, now))) || PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority) || a.openedAt - b.openedAt
            : b.resolvedAt - a.resolvedAt));

    const submit = (e) => {
        e.preventDefault();
        if (!issue.trim()) return;
        onOpen({ roomId: roomId === '' ? null : Number(roomId), issue, priority });
        setIssue(''); setRoomId(''); setPriority('normal');
    };

    return (
        <section className="space-y-3.5" aria-label="Maintenance">
            <header>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-subtle">Repairs and response times</p>
                <h2 className="mt-1 font-display text-[26px] leading-none text-fg">Maintenance</h2>
                <p className="mt-1.5 max-w-2xl text-[11.5px] text-fg-muted">
                    Every repair is a ticket: reported, handyman dispatched, fixed. Sending the handyman from a suite's editor opens the ticket automatically.
                    Overdue after {OVERDUE_HOURS.urgent}h (urgent), {OVERDUE_HOURS.normal}h (normal), {OVERDUE_HOURS.low}h (low).
                </p>
            </header>

            <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-5">
                <div className={KPI}><p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">Open</p><p className="mt-1 font-display text-[22px] tabular-nums text-fg">{stats.open}</p></div>
                <div className={KPI}><p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">Overdue</p><p className={`mt-1 font-display text-[22px] tabular-nums ${stats.overdue ? 'text-rose-400' : 'text-fg'}`}>{stats.overdue}</p></div>
                <div className={KPI}><p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">Avg response (30d)</p><p className="mt-1 font-display text-[22px] tabular-nums text-fg">{stats.avgResponseMin == null ? '—' : `${stats.avgResponseMin} min`}</p></div>
                <div className={KPI}><p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">Avg time to fix (30d)</p><p className="mt-1 font-display text-[22px] tabular-nums text-fg">{stats.avgFixHours == null ? '—' : `${stats.avgFixHours} h`}</p></div>
                <div className={KPI}><p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">Repair cost (30d)</p><p className="mt-1 font-display text-[22px] tabular-nums text-fg">${stats.cost.toLocaleString()}</p></div>
            </div>

            <form onSubmit={submit} className="flex flex-wrap items-end gap-2 rounded-xl border border-fg/[0.07] bg-shell-850 p-3">
                <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted">Suite
                    <select value={roomId} onChange={e => setRoomId(e.target.value)} className={`${FIELD} mt-1 block w-28`}>
                        <option value="">Common area</option>
                        {rooms.map(r => <option key={r.id} value={r.id}>Suite {r.id}</option>)}
                    </select>
                </label>
                <label className="min-w-[220px] flex-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted">Issue
                    <input value={issue} onChange={e => setIssue(e.target.value)} placeholder="AC not cooling, leak under sink..." className={`${FIELD} mt-1 block w-full`} />
                </label>
                <label className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted">Priority
                    <select value={priority} onChange={e => setPriority(e.target.value)} className={`${FIELD} mt-1 block w-28`}>
                        {PRIORITIES.map(p => <option key={p} value={p}>{p}</option>)}
                    </select>
                </label>
                <button type="submit" className="cursor-pointer rounded-md bg-brand-600 px-4 py-2.5 text-[11px] font-bold text-white hover:bg-brand-500">
                    <i className="fa-solid fa-plus mr-1.5" aria-hidden="true"></i>Log repair
                </button>
            </form>

            <div className="flex gap-1.5">
                {['open', 'resolved'].map(k => (
                    <button key={k} type="button" onClick={() => setShow(k)} aria-pressed={show === k}
                        className={`${BTN} ${show === k ? 'bg-fg/[0.1] text-fg' : 'text-fg-muted hover:bg-fg/[0.05]'}`}>
                        {k === 'open' ? 'Open tickets' : 'Fixed'}
                    </button>
                ))}
            </div>

            <div className="overflow-x-auto rounded-xl border border-fg/[0.07] bg-shell-850">
                <table className="w-full text-left text-[11.5px]">
                    <thead className="text-[9.5px] uppercase tracking-[0.14em] text-fg-subtle">
                        <tr>
                            <th className="px-3 py-2">Suite</th><th className="px-3 py-2">Issue</th><th className="px-3 py-2">Priority</th>
                            <th className="px-3 py-2">Status</th><th className="px-3 py-2">Reported</th>
                            <th className="px-3 py-2">{show === 'open' ? 'Waiting' : 'Response / fix'}</th><th className="px-3 py-2"></th>
                        </tr>
                    </thead>
                    <tbody>
                        {list.length === 0 && (
                            <tr><td colSpan={7} className="px-3 py-6 text-center text-fg-muted">{show === 'open' ? 'No open repairs.' : 'No fixed repairs yet.'}</td></tr>
                        )}
                        {list.map(t => {
                            const overdue = isOverdue(t, now);
                            const status = ticketStatus(t);
                            return (
                                <tr key={t.id} className="border-t border-fg/[0.06] align-top">
                                    <td className="px-3 py-2 font-bold tabular-nums text-fg">{t.roomId ?? 'Common'}</td>
                                    <td className="px-3 py-2 text-fg-2">{t.issue}{t.resolution && <div className="text-[10.5px] text-fg-muted">Fix: {t.resolution}{t.cost ? ` · $${t.cost}` : ''}</div>}</td>
                                    <td className={`px-3 py-2 capitalize ${t.priority === 'urgent' ? 'text-rose-300' : 'text-fg-3'}`}>{t.priority}</td>
                                    <td className="px-3 py-2 capitalize text-fg-3">{status}{t.dispatchChannel && status !== 'open' ? ` (${t.dispatchChannel})` : ''}</td>
                                    <td className="px-3 py-2 tabular-nums text-fg-3">{new Date(t.openedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}</td>
                                    <td className={`px-3 py-2 tabular-nums ${overdue ? 'font-bold text-rose-400' : 'text-fg-3'}`}>
                                        {show === 'open' ? `${ago(t.openedAt, now)}${overdue ? ' · overdue' : ''}` : `${duration(t.openedAt, t.dispatchedAt)} / ${duration(t.openedAt, t.resolvedAt)}`}
                                    </td>
                                    <td className="whitespace-nowrap px-3 py-2 text-right">
                                        {status === 'open' && (
                                            <button type="button" onClick={() => onDispatch(t.id)} className={`${BTN} bg-amber-500/15 text-amber-200 hover:bg-amber-500/25`}>Dispatched</button>
                                        )}
                                        {status !== 'resolved' && resolving !== t.id && (
                                            <button type="button" onClick={() => { setResolving(t.id); setResolution(''); setCost(''); }} className={`${BTN} ml-1.5 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25`}>Fixed</button>
                                        )}
                                        {resolving === t.id && (
                                            <span className="inline-flex flex-wrap items-center gap-1.5">
                                                <input value={resolution} onChange={e => setResolution(e.target.value)} placeholder="What was done" className={`${FIELD} w-40 p-1.5`} />
                                                <input value={cost} onChange={e => setCost(e.target.value)} type="number" min="0" placeholder="$ parts" className={`${FIELD} w-20 p-1.5`} />
                                                <button type="button" onClick={() => { onResolve(t.id, { resolution, cost }); setResolving(null); }} className={`${BTN} bg-emerald-600 text-white`}>Save</button>
                                                <button type="button" onClick={() => setResolving(null)} className={`${BTN} text-fg-muted`}>Cancel</button>
                                            </span>
                                        )}
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
