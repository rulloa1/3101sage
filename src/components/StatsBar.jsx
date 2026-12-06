import React from 'react';

export default function StatsBar({ rooms, currentStatusFilter, onStatusFilter, dict }) {
    const count = (status) => rooms.filter((room) => room.status === status).length;
    const maintenance = rooms.filter((room) => room.status === 'maintenance' || room.status === 'dnd').length;
    const clean = count('clean');
    const pct = rooms.length > 0 ? Math.round((clean / rooms.length) * 100) : 0;

    const tiles = [
        {
            key: 'ALL', value: rooms.length, label: dict.allSuites, icon: 'fa-building',
            iconBg: 'bg-fg/[0.07] text-fg-2'
        },
        {
            key: 'clean', value: clean, label: dict.clean, icon: 'fa-circle-check',
            iconBg: 'bg-emerald-500/15 text-emerald-400'
        },
        {
            key: 'cleaning', value: count('cleaning'), label: dict.cleaning, icon: 'fa-arrows-rotate',
            iconBg: 'bg-amber-500/15 text-amber-400'
        },
        {
            key: 'dirty', value: count('dirty'), label: dict.dirty, icon: 'fa-broom',
            iconBg: 'bg-rose-500/15 text-rose-400'
        },
        {
            key: 'occupied', value: count('occupied'), label: dict.occupied, icon: 'fa-bed',
            iconBg: 'bg-blue-500/15 text-blue-400'
        },
        {
            key: 'maintenance', value: maintenance, label: dict.maintenance, icon: 'fa-screwdriver-wrench',
            iconBg: 'bg-violet-500/15 text-violet-400'
        }
    ];

    return (
        <section className="overflow-hidden rounded-xl border border-fg/10 bg-shell-850" aria-label={dict.readinessLabel}>
            <div className="grid items-center gap-4 bg-shell-800/45 px-4 py-4 sm:grid-cols-[1fr_minmax(150px,34%)] sm:px-5">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-3xl font-extrabold leading-none tabular-nums text-fg">{pct}%</span>
                    <h2 className="text-sm font-bold text-fg">{dict.readinessLabel}</h2>
                    <p className="text-xs font-medium text-fg-muted">{clean} {dict.roomsReadyOf} {rooms.length} {dict.roomsReadySuffix}</p>
                </div>
                <div role="progressbar" aria-label={dict.readinessLabel} aria-valuenow={pct}
                    className="h-2 overflow-hidden rounded-full bg-fg/10">
                    <div className="h-full rounded-full bg-emerald-600" style={{ width: `${pct}%` }}></div>
                </div>
            </div>
            <div className="grid grid-cols-2 gap-px border-t border-fg/10 bg-shell-700 sm:grid-cols-3 xl:grid-cols-6">
                {tiles.map((tile) => {
                    const isActive = currentStatusFilter === tile.key;
                    return (
                        <button
                            key={tile.key}
                            type="button"
                            aria-pressed={isActive}
                            aria-label={`${tile.label} — ${tile.value}`}
                            onClick={() => onStatusFilter(tile.key)}
                            className={`relative flex min-h-[68px] items-center gap-2.5 bg-shell-850 px-3 py-2.5 text-left transition hover:bg-shell-800 focus-visible:z-10 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500 ${isActive ? 'shadow-[inset_0_-3px_0_rgb(var(--fg)/0.65)]' : ''}`}
                        >
                            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${tile.iconBg}`}>
                                <i className={`fa-solid ${tile.icon} text-[11px]`} aria-hidden="true"></i>
                            </span>
                            <span className="min-w-0 flex-1">
                                <span className="block text-xl font-extrabold leading-none tabular-nums text-fg">{tile.value}</span>
                                <span className="mt-1 block text-xs font-semibold leading-tight text-fg-muted">{tile.label}</span>
                            </span>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}
