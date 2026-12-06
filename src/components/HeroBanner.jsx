import React, { useEffect, useState } from 'react';
import frontDesk from '../assets/hotel-front-desk-parc.jpg';
import { LOCATION_LINE } from '../constants/brand';
export default function HeroBanner({ dict, currentLang }) {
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

    const clock = {
        timeZone: 'America/Chicago',
        hour: 'numeric',
        minute: '2-digit'
    };
    const locale = currentLang === 'es' ? 'es-US' : 'en-US';

    return (
        // The front desk office in the garage (the PARC HOTEL door and the
        // desk windows); the scrim keeps it dark so the white heading reads.
        <section className="theme-dark-scope relative overflow-hidden rounded-xl border border-fg/10 shadow-lg">
            <img
                src={frontDesk}
                alt=""
                aria-hidden="true"
                decoding="async"
                className="absolute inset-0 h-full w-full object-cover object-[25%_58%]"
            />
            <div className="hero-scrim absolute inset-0" aria-hidden="true"></div>
            <div className="relative flex min-h-[132px] flex-wrap items-end justify-between gap-3 px-5 pb-4 pt-10 sm:min-h-[150px] sm:px-6">
                <div>
                    <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.16em] text-fg-3">
                        <i className="fa-solid fa-location-dot text-[10px]" aria-hidden="true"></i>
                        {LOCATION_LINE}
                    </p>
                    <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-fg sm:text-4xl">{dict.frontDeskTab}</h1>
                </div>
                <time dateTime={now.toISOString()} className="rounded-lg border border-white/15 bg-black/35 px-3 py-1.5 text-sm font-medium text-fg-3 backdrop-blur-sm">
                    {now.toLocaleDateString(locale, { timeZone: clock.timeZone, weekday: 'short', month: 'short', day: 'numeric' })}
                    <span className="ml-2 font-bold tabular-nums text-fg">{now.toLocaleTimeString(locale, clock)}</span>
                </time>
            </div>
        </section>
    );
}
