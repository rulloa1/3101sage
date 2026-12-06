import React from 'react';
import { PORTFOLIO_MODULES, PORTFOLIO_STATS } from '../constants/portfolio';

// The first thing on the Front Desk: what this system is, at a glance, with a
// link to the full portfolio page.
export default function BuiltForSageCard() {
    return (
        <section className="rounded-xl border border-brass-400/30 bg-shell-850 px-5 py-4" aria-label="Built for 3101 Sage">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-brass-400">Built for 3101 Sage</p>
                    <p className="mt-0.5 text-[13px] font-bold text-fg">
                        {PORTFOLIO_MODULES.length} work areas · {PORTFOLIO_STATS[0].value} updates shipped · {PORTFOLIO_STATS[2].value} automated checks
                    </p>
                    <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[11.5px] text-fg-muted">
                        {PORTFOLIO_MODULES.map(m => (
                            <span key={m.title} className="whitespace-nowrap">
                                <i className={`${m.brand ? 'fa-brands' : 'fa-solid'} ${m.icon} mr-1 text-[10px] text-fg-subtle`} aria-hidden="true"></i>{m.title}
                            </span>
                        ))}
                    </p>
                </div>
                <a href="#portfolio" className="shrink-0 rounded-lg bg-brand-600 px-4 py-2 text-[12px] font-bold text-white hover:bg-brand-500">
                    See everything built <i className="fa-solid fa-arrow-right ml-1" aria-hidden="true"></i>
                </a>
            </div>
        </section>
    );
}
