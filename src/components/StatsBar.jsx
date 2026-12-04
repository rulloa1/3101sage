import React from 'react';

function ReadinessRing({ pct }) {
    const radius = 26;
    const circumference = 2 * Math.PI * radius;
    const dash = (Math.min(100, Math.max(0, pct)) / 100) * circumference;

    return (
        <svg viewBox="0 0 64 64" className="h-14 w-14 -rotate-90" role="img" aria-label={`${pct}% ready`}>
            <circle cx="32" cy="32" r={radius} fill="none" stroke="rgba(255,255,255,0.10)" strokeWidth="5" />
            <circle
                cx="32" cy="32" r={radius} fill="none"
                stroke="#10b981" strokeWidth="5" strokeLinecap="round"
                strokeDasharray={`${dash} ${circumference}`}
            />
        </svg>
    );
}

const TILE_BASE =
    'group relative flex cursor-pointer items-center gap-3 rounded-lg border px-3 py-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70';

export default function StatsBar({ rooms, currentStatusFilter, onStatusFilter, dict }) {
    const count = (status) => rooms.filter((room) => room.status === status).length;
    const maintenance = rooms.filter((room) => room.status === 'maintenance' || room.status === 'dnd').length;
    const clean = count('clean');
    const pct = rooms.length > 0 ? Math.round((clean / rooms.length) * 100) : 0;

    const tiles = [
        {
            key: 'ALL', value: rooms.length, label: dict.allSuites, icon: 'fa-building',
            border: 'border-white/10', iconBg: 'bg-white/[0.07] text-slate-200',
            active: 'ring-2 ring-slate-300/70', idle: 'hover:border-white/25'
        },
        {
            key: 'clean', value: clean, label: dict.clean, icon: 'fa-circle-check',
            border: 'border-emerald-500/40', iconBg: 'bg-emerald-500/15 text-emerald-400',
            active: 'ring-2 ring-emerald-400', idle: 'hover:border-emerald-400/70'
        },
        {
            key: 'cleaning', value: count('cleaning'), label: dict.cleaning, icon: 'fa-arrows-rotate',
            border: 'border-amber-500/40', iconBg: 'bg-amber-500/15 text-amber-400',
            active: 'ring-2 ring-amber-400', idle: 'hover:border-amber-400/70'
        },
        {
            key: 'dirty', value: count('dirty'), label: dict.dirty, icon: 'fa-broom',
            border: 'border-rose-500/40', iconBg: 'bg-rose-500/15 text-rose-400',
            active: 'ring-2 ring-rose-400', idle: 'hover:border-rose-400/70'
        },
        {
            key: 'occupied', value: count('occupied'), label: dict.occupied, icon: 'fa-bed',
            border: 'border-blue-500/40', iconBg: 'bg-blue-500/15 text-blue-400',
            active: 'ring-2 ring-blue-400', idle: 'hover:border-blue-400/70'
        },
        {
            key: 'maintenance', value: maintenance, label: dict.maintenance, icon: 'fa-screwdriver-wrench',
            border: 'border-violet-500/40', iconBg: 'bg-violet-500/15 text-violet-400',
            active: 'ring-2 ring-violet-400', idle: 'hover:border-violet-400/70'
        }
    ];

    return (
        <section className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-3 2xl:grid-cols-7" aria-label="Suite status overview">
            <div className="col-span-2 flex items-center gap-3 rounded-lg border border-white/[0.07] bg-shell-850 px-3 py-3 sm:col-span-1 xl:col-span-3 2xl:col-span-1">
                <div className="relative flex items-center justify-center">
                    <ReadinessRing pct={pct} />
                    <span className="absolute text-[13px] font-extrabold tabular-nums text-white">{pct}%</span>
                </div>
                <div className="min-w-0">
                    <p className="text-[11px] font-bold leading-tight text-white">{dict.readinessLabel}</p>
                    <p className="mt-0.5 text-[10px] font-medium text-slate-400">
                        {clean} {dict.roomsReadyOf} {rooms.length} {dict.roomsReadySuffix}
                    </p>
                </div>
            </div>

            {tiles.map((tile) => {
                const isActive = currentStatusFilter === tile.key;
                return (
                    <button
                        key={tile.key}
                        type="button"
                        aria-pressed={isActive}
                        aria-label={`${tile.label} — ${tile.value}`}
                        onClick={() => onStatusFilter(tile.key)}
                        className={`${TILE_BASE} border-white/[0.08] bg-shell-850 ${isActive ? 'ring-1 ring-inset ring-slate-400/70' : 'hover:border-white/25'}`}
                    >
                        <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${tile.iconBg}`}>
                            <i className={`fa-solid ${tile.icon} text-[11px]`} aria-hidden="true"></i>
                        </span>
                        <span className="min-w-0 flex-1">
                            <span className="block text-[19px] font-extrabold leading-none tabular-nums text-white">{tile.value}</span>
                            <span className="mt-1 block text-[10px] font-semibold leading-tight text-slate-400">{tile.label}</span>
                        </span>
                    </button>
                );
            })}
        </section>
    );
}
