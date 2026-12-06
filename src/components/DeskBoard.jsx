import React, { useMemo } from 'react';
import { folioTotals, getFolio } from '../services/folioService';

// One tile per suite, grouped by floor and section, so the desk can read the whole property
// without scrolling through photo cards. Colours match the status language used
// by the cards and the stat tiles.
const STATUS = {
    clean: { label: 'Clean', text: 'text-emerald-300', dot: 'bg-emerald-400', tile: 'border-emerald-500/45 bg-emerald-500/[0.08] hover:bg-emerald-500/[0.14]', bar: 'bg-emerald-500' },
    cleaning: { label: 'Cleaning', text: 'text-amber-300', dot: 'bg-amber-400', tile: 'border-amber-500/45 bg-amber-500/[0.08] hover:bg-amber-500/[0.14]', bar: 'bg-amber-500' },
    dirty: { label: 'Dirty', text: 'text-rose-300', dot: 'bg-rose-400', tile: 'border-rose-500/45 bg-rose-500/[0.08] hover:bg-rose-500/[0.14]', bar: 'bg-rose-500' },
    occupied: { label: 'Occupied', text: 'text-sky-300', dot: 'bg-sky-400', tile: 'border-sky-500/45 bg-sky-500/[0.08] hover:bg-sky-500/[0.14]', bar: 'bg-sky-500' },
    dnd: { label: 'DND', text: 'text-violet-300', dot: 'bg-violet-400', tile: 'border-violet-500/45 bg-violet-500/[0.08] hover:bg-violet-500/[0.14]', bar: 'bg-violet-500' },
    maintenance: { label: 'Maint', text: 'text-violet-300', dot: 'bg-violet-400', tile: 'border-violet-500/45 bg-violet-500/[0.08] hover:bg-violet-500/[0.14]', bar: 'bg-violet-500' }
};

const ORDER = ['clean', 'cleaning', 'dirty', 'occupied', 'dnd', 'maintenance'];

// Whole dollars keep the badge inside a narrow tile; the exact figure is in the
// tile's tooltip for whoever is collecting.
const badgeAmount = (value) => (value >= 1000
    ? `$${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`
    : `$${Math.round(value)}`);

export default function DeskBoard({ rooms, ledger, onOpenEdit }) {
    const counts = useMemo(() => {
        const base = { clean: 0, cleaning: 0, dirty: 0, occupied: 0, dnd: 0, maintenance: 0 };
        rooms.forEach((room) => {
            if (base[room.status] !== undefined) base[room.status] += 1;
        });
        return base;
    }, [rooms]);

    const owedByRoom = useMemo(() => {
        const owed = {};
        if (!ledger) return owed;
        rooms.forEach((room) => {
            const balance = folioTotals(getFolio(ledger, room.id)).balance;
            if (balance > 0) owed[room.id] = balance;
        });
        return owed;
    }, [ledger, rooms]);

    // Grouped by floor, then by section (wing) in the order the room list keeps
    // them — at 3101 Sage that is 9–16, 1–8, 17–32, the order the desk works.
    const byFloor = useMemo(() => {
        const groups = new Map();
        rooms.forEach((room, index) => {
            const floor = Number(room.floor) || 0;
            const wing = room.wing || '';
            const key = `${floor}|${wing}`;
            if (!groups.has(key)) groups.set(key, { floor, wing, first: index, list: [] });
            groups.get(key).list.push(room);
        });
        const floorCount = new Set([...groups.values()].map((g) => g.floor)).size;
        return [...groups.values()]
            .sort((a, b) => (a.floor - b.floor) || (a.first - b.first))
            .map(({ floor, wing, list }) => ({
                key: `${floor}|${wing}`,
                label: wing ? (floorCount > 1 ? `Floor ${floor} · ${wing}` : wing) : `Floor ${floor}`,
                list: list.slice().sort((a, b) => a.id - b.id),
                clean: list.filter((room) => room.status === 'clean').length,
                dirty: list.filter((room) => room.status === 'dirty').length
            }));
    }, [rooms]);

    const total = rooms.length;
    if (!total) return null;

    const ready = counts.clean;
    const needsTurn = counts.dirty + counts.cleaning;
    const share = (value) => (total ? (value / total) * 100 : 0);

    return (
        <section aria-label="Room status board" className="rounded-lg border border-fg/[0.07] bg-shell-850 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-fg-muted">At a glance</p>
                    <h3 className="mt-1 font-display text-[24px] leading-none text-fg">Room board</h3>
                </div>
                <div className="flex items-center gap-5 text-right">
                    <div>
                        <p className="font-display text-[24px] leading-none tabular-nums text-emerald-300">{ready}</p>
                        <p className="mt-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-fg-muted">ready to sell</p>
                    </div>
                    <div>
                        <p className="font-display text-[24px] leading-none tabular-nums text-rose-300">{needsTurn}</p>
                        <p className="mt-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-fg-muted">need turnover</p>
                    </div>
                    <div>
                        <p className="font-display text-[24px] leading-none tabular-nums text-fg">{total}</p>
                        <p className="mt-1 text-[10.5px] font-bold uppercase tracking-[0.12em] text-fg-muted">suites shown</p>
                    </div>
                </div>
            </div>

            <div className="mt-4 flex h-2.5 overflow-hidden rounded-full bg-fg/[0.06]" role="img" aria-label={`${ready} of ${total} suites ready`}>
                {ORDER.map((key) => counts[key] > 0 ? (
                    <span key={key} className={`${STATUS[key].bar} h-full`} style={{ width: `${share(counts[key])}%` }} title={`${counts[key]} ${STATUS[key].label}`} />
                ) : null)}
            </div>

            <div className="mt-2.5 flex flex-wrap gap-2">
                {ORDER.map((key) => (
                    <span key={key} className="flex items-center gap-2 rounded-md border border-fg/[0.07] bg-fg/[0.03] px-2.5 py-1 text-[12px] font-semibold text-fg-2">
                        <span className={`h-2 w-2 rounded-full ${STATUS[key].dot}`} aria-hidden="true"></span>
                        {STATUS[key].label}
                        <span className="tabular-nums text-fg">{counts[key]}</span>
                    </span>
                ))}
            </div>

            <div className="mt-4 space-y-3.5">
                {byFloor.map((floor) => (
                    <div key={floor.key}>
                        <div className="mb-1.5 flex items-baseline justify-between">
                            <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-fg-muted">{floor.label}</p>
                            <p className="text-[11px] font-semibold text-fg-muted">
                                {floor.clean} clean · {floor.dirty} dirty · {floor.list.length} suites
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
                            {floor.list.map((room) => {
                                const theme = STATUS[room.status] || STATUS.dirty;
                                return (
                                    <button
                                        key={room.id}
                                        type="button"
                                        onClick={() => onOpenEdit(room.id)}
                                        title={`Suite ${room.id} · ${room.type}${room.wing ? ` · ${room.wing}` : ''}${room.notes ? ` · ${room.notes}` : ''}${owedByRoom[room.id] ? ` · owes $${owedByRoom[room.id].toFixed(2)}` : ''}`}
                                        aria-label={`Suite ${room.id}, ${theme.label}${owedByRoom[room.id] ? `, owes $${owedByRoom[room.id].toFixed(2)}` : ''}`}
                                        className={`flex min-h-[52px] cursor-pointer flex-col gap-1 rounded-md border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 ${theme.tile}`}
                                    >
                                        <span className="flex items-baseline justify-between gap-1">
                                            <span className="font-display text-[19px] leading-none tabular-nums text-fg">{room.id}</span>
                                            {owedByRoom[room.id] ? (
                                                <span
                                                    className="flex-shrink-0 rounded bg-rose-600 px-1.5 text-[10px] font-bold leading-[16px] tabular-nums text-white"
                                                    title={`Suite ${room.id} owes $${owedByRoom[room.id].toFixed(2)}`}
                                                >
                                                    {badgeAmount(owedByRoom[room.id])}
                                                </span>
                                            ) : (
                                                <span className={`h-2 w-2 flex-shrink-0 rounded-full ${theme.dot}`} aria-hidden="true"></span>
                                            )}
                                        </span>
                                        <span className={`flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.06em] ${theme.text}`}>
                                            <span className={`h-1.5 w-1.5 flex-shrink-0 rounded-full ${theme.dot}`} aria-hidden="true"></span>
                                            <span className="truncate">{theme.label}</span>
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>
                ))}
            </div>
        </section>
    );
}
