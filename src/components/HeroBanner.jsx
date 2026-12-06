import React, { useEffect, useState } from 'react';
import { PROPERTY, LOCATION_LINE } from '../constants/brand';
import hotelFrontDeskParc from '../assets/hotel-front-desk-parc.jpg';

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
        // A photo, so it stays dark in both themes — same convention as the
        // Housekeeping and Audit hero banners.
        <section className="theme-dark-scope relative overflow-hidden rounded-xl border border-fg/10 shadow-xl">
            <div
                className="absolute inset-0 bg-cover bg-center filter brightness-[0.55] contrast-[1.05]"
                style={{ backgroundImage: `url(${hotelFrontDeskParc})` }}
                aria-hidden="true"
            ></div>
            <div className="absolute inset-0 bg-gradient-to-r from-shell-950 via-shell-950/80 to-shell-950/35" aria-hidden="true"></div>

            <div className="relative z-10 flex flex-wrap items-end justify-between gap-4 p-5 sm:p-6">
                <div>
                    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-brand-300">3101 Sage &middot; Operations</p>
                    <h1 className="mt-1.5 font-display text-[28px] leading-none text-fg sm:text-[32px]">{title}</h1>
                    <p className="mt-2 text-xs font-medium text-fg-3">
                        {roomCount} suites <span aria-hidden="true">&middot;</span>{' '}
                        <span className={cloudStatus.connected ? 'text-emerald-400' : 'text-amber-300'}>
                            {cloudStatus.connected ? 'Live status' : 'Reconnecting'}
                        </span>
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <div className="text-right">
                        <p className="font-display text-xl leading-none tabular-nums text-fg">
                            {now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </p>
                        <p className="mt-1.5 text-[11px] font-medium text-fg-3">
                            {now.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}
                        </p>
                    </div>
                    <div className="hidden items-center gap-2.5 rounded-xl border border-fg/15 bg-black/40 px-3.5 py-2.5 backdrop-blur-md sm:flex">
                        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 shadow-lg shadow-brand-600/30">
                            <span className="font-black text-[11px] tracking-wider text-fg">OYO</span>
                        </div>
                        <div>
                            <div className="text-[9.5px] font-semibold uppercase tracking-wider text-fg-muted">Property #{PROPERTY.oyoId}</div>
                            <div className="text-[11.5px] font-bold text-fg">{PROPERTY.shortName}</div>
                            <div className="text-[10.5px] font-medium text-fg-muted">{LOCATION_LINE}</div>
                        </div>
                    </div>
                </div>
            </div>
        </section>
    );
}
