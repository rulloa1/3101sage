import React, { useEffect, useState } from 'react';

export default function HeroBanner({ dict, activeView, roomCount, cloudStatus }) {
    const [now, setNow] = useState(() => new Date());

    // Minute resolution is all the banner shows, so tick on the minute boundary
    // instead of re-rendering the hero every second.
    useEffect(() => {
        let timer;
        const schedule = () => {
            timer = setTimeout(() => {
                setNow(new Date());
                schedule();
            }, 60000 - (Date.now() % 60000));
        };
        schedule();
        return () => clearTimeout(timer);
    }, []);

    const title =
        activeView === 'housekeeping' ? dict.housekeepingTab
            : activeView === 'audit' ? dict.auditTab
                : dict.frontDeskTab;

    return (
        <section className="flex flex-wrap items-end justify-between gap-4 border-b border-white/[0.08] px-1 pb-4 pt-2">
            <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-brand-300">3101 Sage · Operations</p>
                <h1 className="mt-2 text-[24px] font-bold leading-none text-white">{title}</h1>
                <p className="mt-2 text-xs text-slate-400">{roomCount} suites <span aria-hidden="true">·</span> <span className={cloudStatus.connected ? 'text-emerald-400' : 'text-amber-300'}>{cloudStatus.connected ? 'Live status' : 'Reconnecting'}</span></p>
            </div>
            <div className="text-right">
                <p className="text-lg font-semibold leading-none tabular-nums text-slate-100">{now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                <p className="mt-1.5 text-[11px] text-slate-400">{now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}</p>
            </div>
        </section>
    );
}
