import React from 'react';
import BrandMark from './BrandMark';
import { BRAND, PROPERTY } from '../constants/brand';
import { PORTFOLIO_STATS, PORTFOLIO_MODULES, PORTFOLIO_DOCUMENTS } from '../constants/portfolio';
import exterior from '../assets/sage-entrance.jpg';

// Everything built for the property, on one page (#portfolio). Linked from the
// top of the Front Desk; prints cleanly with the browser's Print button.
export default function PortfolioPage() {
    return (
        <main className="min-h-screen bg-shell-950 text-fg print:bg-white">
            <section className="theme-dark-scope relative overflow-hidden">
                <img src={exterior} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" />
                <div className="hero-scrim absolute inset-0" aria-hidden="true"></div>
                <div className="relative mx-auto max-w-6xl px-5 pb-10 pt-8 sm:px-8">
                    <div className="flex items-center justify-between gap-3 print:hidden">
                        <a href="./" className="rounded-lg border border-white/20 bg-black/30 px-3 py-1.5 text-[12px] font-semibold text-fg-2 backdrop-blur hover:bg-black/50">
                            <i className="fa-solid fa-arrow-left mr-1.5" aria-hidden="true"></i>Back to the dashboard
                        </a>
                        <button type="button" onClick={() => window.print()} className="rounded-lg bg-white px-3 py-1.5 text-[12px] font-bold text-ink-900 hover:bg-bone-50">
                            <i className="fa-solid fa-print mr-1.5" aria-hidden="true"></i>Print / save as PDF
                        </button>
                    </div>
                    <div className="mt-10 flex items-center gap-3">
                        <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1.5"><BrandMark className="h-full w-full" /></span>
                        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-fg-3">{PROPERTY.address} · Houston · {BRAND.tag}</p>
                    </div>
                    <h1 className="mt-3 max-w-3xl font-display text-4xl leading-tight text-fg sm:text-5xl">Built for 3101 Sage</h1>
                    <p className="mt-3 max-w-2xl text-[14px] text-fg-3">
                        RoomSync Pro is a complete operations system designed and built for this property: front desk, housekeeping, reservations,
                        cash, maintenance, guest messaging and tax reporting, live on every staff phone and PC.
                    </p>
                    <div className="mt-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
                        {PORTFOLIO_STATS.map(s => (
                            <div key={s.label} className="rounded-xl border border-white/15 bg-black/35 px-4 py-3 backdrop-blur">
                                <p className="font-display text-3xl tabular-nums text-fg">{s.value}</p>
                                <p className="text-[12px] font-bold text-fg-2">{s.label}</p>
                                <p className="text-[11px] text-fg-muted">{s.note}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            <section className="mx-auto max-w-6xl px-5 py-10 sm:px-8">
                <h2 className="font-display text-2xl text-fg">What the system does</h2>
                <div className="mt-5 grid gap-4 md:grid-cols-2">
                    {PORTFOLIO_MODULES.map((m, i) => (
                        <article key={m.title} className="break-inside-avoid rounded-xl border border-fg/[0.08] bg-shell-850 p-5">
                            <div className="flex items-center gap-3">
                                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600/20 text-brand-300">
                                    <i className={`${m.brand ? 'fa-brands' : 'fa-solid'} ${m.icon}`} aria-hidden="true"></i>
                                </span>
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">{String(i + 1).padStart(2, '0')}</p>
                                    <h3 className="text-[16px] font-bold text-fg">{m.title}</h3>
                                </div>
                            </div>
                            <p className="mt-3 text-[13px] font-semibold text-fg-2">{m.benefit}</p>
                            <ul className="mt-2 space-y-1.5 text-[12.5px] text-fg-3">
                                {m.items.map(item => (
                                    <li key={item} className="flex gap-2"><i className="fa-solid fa-check mt-1 text-[10px] text-emerald-400" aria-hidden="true"></i><span>{item}</span></li>
                                ))}
                            </ul>
                        </article>
                    ))}
                </div>

                <h2 className="mt-12 font-display text-2xl text-fg">Supporting work</h2>
                <div className="mt-4 overflow-hidden rounded-xl border border-fg/[0.08]">
                    <table className="w-full text-left text-[13px]">
                        <tbody>
                            {PORTFOLIO_DOCUMENTS.map(d => (
                                <tr key={d.title} className="border-t border-fg/[0.06] first:border-t-0">
                                    <td className="bg-shell-850 px-4 py-3 font-semibold text-fg-2">{d.title}</td>
                                    <td className="bg-shell-850 px-4 py-3 text-right text-fg-muted">{d.kind}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>

                <p className="mt-10 text-[12px] text-fg-muted">
                    Live at <a className="underline" href="./">{window.location.host || 'the dashboard'}</a>. Built and maintained by Rory Ulloa, Owner, <a className="underline" href="https://theroyeffect.com" target="_blank" rel="noreferrer">theROYeffect.com</a>.
                </p>
            </section>
        </main>
    );
}
