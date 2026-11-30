import React, { useEffect, useState } from 'react';
import heroPhoto from '../assets/hotel-hero-bg.jpg';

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
        <section className="relative overflow-hidden rounded-2xl border border-white/[0.07]">
            <img src={heroPhoto} alt="" className="absolute inset-0 h-full w-full object-cover" />
            <div className="hero-scrim absolute inset-0" aria-hidden="true"></div>

            <div className="relative flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-end sm:justify-between sm:px-7 sm:py-6">
                <div className="min-w-0">
                    <h1 className="flex flex-wrap items-baseline gap-2 text-[26px] font-extrabold leading-none tracking-tight text-white sm:text-[32px]">
                        RoomSync Pro
                        <span className="align-super text-[10px] font-bold tracking-normal text-slate-300">™</span>
                    </h1>
                    <p className="mt-1.5 text-[12.5px] font-semibold text-slate-300">Hotel Operations, Simplified.</p>
                    <p className="mt-2.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                        <span className="rounded border border-white/15 bg-white/[0.06] px-1.5 py-0.5 text-slate-200">{title}</span>
                        <span aria-hidden="true">·</span>
                        <span>{roomCount} suites</span>
                        <span aria-hidden="true">·</span>
                        <span className={cloudStatus.connected ? 'text-emerald-300' : 'text-amber-300'}>
                            {cloudStatus.connected ? 'Live' : 'Reconnecting'}
                        </span>
                    </p>
                </div>

                <div className="flex items-end gap-4 sm:gap-5">
                    <div className="text-right">
                        <p className="text-[22px] font-extrabold leading-none tabular-nums text-white sm:text-[26px]">
                            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <p className="mt-1 text-[10.5px] font-semibold text-slate-300">
                            {now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                        <p className="text-[9.5px] font-semibold uppercase tracking-[0.16em] text-slate-500">Houston, TX</p>
                    </div>
                </div>
            </div>
        </section>
    );
}
