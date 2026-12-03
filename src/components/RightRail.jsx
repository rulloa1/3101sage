import React from 'react';
import { formatElapsed } from '../services/checkoutService';

function Panel({ title, icon, action, children }) {
    return (
        <section className="rounded-xl border border-white/[0.07] bg-shell-850 p-3.5">
            <div className="flex items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 text-[12.5px] font-bold text-white">
                    <i className={`fa-solid ${icon} text-[12px] text-brand-400`} aria-hidden="true"></i>
                    {title}
                </h2>
                {action}
            </div>
            <div className="mt-3">{children}</div>
        </section>
    );
}

function Bar({ pct, tone }) {
    return (
        <span className="mt-1.5 block h-1 w-full overflow-hidden rounded-full bg-white/10">
            <span className={`block h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}></span>
        </span>
    );
}

export default function RightRail({
    dict,
    rooms,
    checkoutLog,
    todayEarlyCount,
    todayEarlyTotal,
    openGuestRequests = [],
    onOpenEarlyCheckin,
    onOpenKeycardSleeve,
    onOpenShiftReport,
    onOpenAddRoom,
    onOpenFlyers,
    onResolveGuestRequest
}) {
    const total = rooms.length || 1;
    const clean = rooms.filter((room) => room.status === 'clean').length;
    const occupied = rooms.filter((room) => room.status === 'occupied').length;
    const maintenance = rooms.filter((room) => room.status === 'maintenance' || room.status === 'dnd').length;

    const todayStr = new Date().toDateString();
    const checkoutsToday = checkoutLog.filter((entry) => new Date(entry.timestamp).toDateString() === todayStr).length;

    const occupancyPct = Math.round((occupied / total) * 100);
    const readyPct = Math.round((clean / total) * 100);

    const quickActions = [
        { label: dict.quickActionCheckIn, icon: 'fa-key', tone: 'bg-emerald-600 hover:bg-emerald-500 text-white', onClick: onOpenEarlyCheckin },
        { label: dict.keycardBtn, icon: 'fa-qrcode', tone: 'bg-blue-600 hover:bg-blue-500 text-white', onClick: onOpenKeycardSleeve },
        { label: dict.shiftReportBtn, icon: 'fa-clipboard-list', tone: 'bg-amber-500 hover:bg-amber-400 text-[#231500]', onClick: onOpenShiftReport },
        { label: dict.addRoomBtn, icon: 'fa-plus', tone: 'bg-brand-600 hover:bg-brand-500 text-white', onClick: onOpenAddRoom },
        { label: dict.flyersTitle, icon: 'fa-qrcode', tone: 'bg-shell-700 hover:bg-shell-600 text-white', onClick: onOpenFlyers }
    ];

    const activity = [
        { label: dict.quickActionCheckIn, value: todayEarlyCount, icon: 'fa-circle-check', tone: 'text-emerald-400' },
        { label: dict.quickActionCheckOut, value: checkoutsToday, icon: 'fa-right-from-bracket', tone: 'text-blue-400' },
        { label: 'Suites ready', value: clean, icon: 'fa-broom', tone: 'text-amber-400' },
        { label: dict.maintenance, value: maintenance, icon: 'fa-screwdriver-wrench', tone: 'text-violet-400' }
    ];

    return (
        <aside className="hidden w-[292px] shrink-0 space-y-3.5 xl:block" aria-label="Operations summary">
            <Panel title="Quick Actions" icon="fa-bolt">
                <div className="grid grid-cols-2 gap-2">
                    {quickActions.map((action) => (
                        <button
                            key={action.label}
                            type="button"
                            onClick={action.onClick}
                            className={`flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-lg px-2 py-3 text-[10.5px] font-bold leading-tight transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 active:scale-[0.98] ${action.tone}`}
                        >
                            <i className={`fa-solid ${action.icon} text-[14px]`} aria-hidden="true"></i>
                            <span className="text-center">{action.label}</span>
                        </button>
                    ))}
                </div>
            </Panel>

            <Panel
                title="Today's Activity"
                icon="fa-chart-simple"
                action={<span className="flex items-center gap-1 text-[9.5px] font-bold uppercase tracking-[0.12em] text-emerald-400"><span className="h-1 w-1 rounded-full bg-emerald-400"></span>Live</span>}
            >
                <ul className="space-y-1.5">
                    {activity.map((item) => (
                        <li key={item.label} className="flex items-center gap-2.5 rounded-lg bg-white/[0.03] px-2.5 py-2">
                            <i className={`fa-solid ${item.icon} text-[11px] ${item.tone}`} aria-hidden="true"></i>
                            <span className="min-w-0 flex-1 truncate text-[11px] font-semibold text-slate-300">{item.value} {item.label}</span>
                            <span className="text-[9.5px] font-semibold uppercase tracking-[0.1em] text-slate-500">Today</span>
                        </li>
                    ))}
                </ul>
                {todayEarlyTotal > 0 && (
                    <p className="mt-2 text-[10.5px] font-semibold text-emerald-300">${todayEarlyTotal} early check-in revenue collected today</p>
                )}
            </Panel>

            {openGuestRequests.length > 0 && (
                <Panel
                    title="Guest Requests"
                    icon="fa-bell"
                    action={<span className="rounded-full bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-300">{openGuestRequests.length} open</span>}
                >
                    <ul className="space-y-1.5">
                        {openGuestRequests.map((req) => (
                            <li key={req.id} className="flex items-center justify-between gap-2 rounded-lg bg-amber-500/[0.06] border border-amber-500/15 px-2.5 py-2">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-[11px] font-bold text-white">
                                        {dict.suiteLabel} {req.roomId} &middot; {req.label}
                                    </p>
                                    <p className="text-[10px] font-medium text-amber-300/90">{formatElapsed(req.requestTimestamp)}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onResolveGuestRequest?.(req.id)}
                                    className="flex-shrink-0 cursor-pointer rounded-md border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-300 transition hover:bg-emerald-500/20"
                                >
                                    <i className="fa-solid fa-check"></i>
                                </button>
                            </li>
                        ))}
                    </ul>
                </Panel>
            )}

            <Panel title="Property Snapshot" icon="fa-chart-column">
                <dl className="space-y-2.5">
                    <div>
                        <div className="flex items-baseline justify-between">
                            <dt className="text-[10.5px] font-semibold text-slate-400">Occupancy</dt>
                            <dd className="text-[11.5px] font-bold tabular-nums text-white">{occupancyPct}%</dd>
                        </div>
                        <Bar pct={occupancyPct} tone="bg-blue-500" />
                    </div>
                    <div>
                        <div className="flex items-baseline justify-between">
                            <dt className="text-[10.5px] font-semibold text-slate-400">Ready to sell</dt>
                            <dd className="text-[11.5px] font-bold tabular-nums text-white">{readyPct}%</dd>
                        </div>
                        <Bar pct={readyPct} tone="bg-emerald-500" />
                    </div>
                    <div className="flex items-baseline justify-between border-t border-white/[0.07] pt-2.5">
                        <dt className="text-[10.5px] font-semibold text-slate-400">Check-outs today</dt>
                        <dd className="text-[11.5px] font-bold tabular-nums text-white">{checkoutsToday}</dd>
                    </div>
                </dl>
            </Panel>
        </aside>
    );
}
