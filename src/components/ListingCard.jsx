import React from 'react';
import { OYO_LOGO } from '../constants/brand';
import { LISTING_STATUS_LABEL } from '../constants/otaListing';

function formatCaptured(iso) {
    return new Date(`${iso}T12:00:00`).toLocaleDateString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric'
    });
}

const TILE_TONE = { rose: 'text-rose-400', amber: 'text-amber-400' };

const CHECK_TONE = {
    match: 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300',
    wrong: 'border-rose-400/30 bg-rose-500/10 text-rose-300',
    gap: 'border-amber-400/30 bg-amber-500/10 text-amber-300'
};

// One dated snapshot of one channel's public listing, checked line by line
// against the building. The data comes from `LISTINGS` in constants/otaListing.
export default function ListingCard({ listing }) {
    const capturedOn = formatCaptured(listing.capturedAt);
    return (
        <div className="space-y-4 rounded-2xl border border-fg/10 bg-[#141924] p-4 shadow-xl sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                    <div className="flex items-center justify-center rounded-xl border border-fg/10 bg-[#0d1017] px-3 py-2 shadow-sm">
                        {listing.id === 'oyo' ? (
                            <img src={OYO_LOGO} alt="OYO" className="h-6 w-auto object-contain" />
                        ) : (
                            <span className="font-display text-[14px] leading-none text-fg">{listing.brand}</span>
                        )}
                    </div>
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                            <h3 className="font-display text-[18px] leading-tight text-fg sm:text-[21px]">{listing.name}</h3>
                            <span className="whitespace-nowrap rounded-sm border border-emerald-400/40 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                                Snapshot · {capturedOn}
                            </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-fg-muted">{listing.subtitle}</p>
                    </div>
                </div>
                <a
                    href={listing.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 rounded-lg border border-fg/10 bg-[#1b2230] px-3 py-2 text-[11px] font-semibold text-fg-2 transition hover:bg-fg/10 hover:text-fg active:scale-[0.98]"
                >
                    <span>Open listing</span>
                    <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-fg-muted" aria-hidden="true"></i>
                </a>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs sm:grid-cols-4">
                {listing.tiles.map((tile) => (
                    <div key={tile.label} className="rounded-xl border border-fg/5 bg-[#171c2b] p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-muted">{tile.label}</div>
                        {tile.items && tile.items.length > 0 ? (
                            <div className="mt-1.5 space-y-1.5">
                                {tile.items.map((item) => (
                                    <div key={item.name} className="text-[11px] font-bold text-fg-2">
                                        {item.name}
                                        {item.size && (
                                            <span className="block text-[10px] font-medium text-fg-muted">{item.size}</span>
                                        )}
                                    </div>
                                ))}
                            </div>
                        ) : tile.items ? (
                            <div className="mt-1 text-[11px] font-bold text-fg-2">{tile.emptyText}</div>
                        ) : (
                            <div className={`mt-0.5 ${tile.tone === 'plain' ? 'text-[12px] font-bold text-fg' : `text-base font-black ${TILE_TONE[tile.tone] || 'text-fg'}`}`}>
                                {tile.value}
                                {tile.unit && <span className="text-[11px] font-medium text-fg-muted"> {tile.unit}</span>}
                            </div>
                        )}
                        {tile.sub && <div className="mt-0.5 text-[10px] leading-snug text-fg-muted">{tile.sub}</div>}
                        {tile.foot && <div className="mt-1.5 text-[10px] text-fg-muted">{tile.foot}</div>}
                        {tile.warn && <div className="mt-1 text-[10px] font-semibold text-amber-300">{tile.warn}</div>}
                    </div>
                ))}
            </div>

            <div className="space-y-3 border-t border-fg/10 pt-4">
                <h4 className="flex items-start gap-2 font-display text-[16px] leading-tight text-fg">
                    <i className="fa-solid fa-clipboard-check mt-0.5 text-[13px] text-amber-400" aria-hidden="true"></i>
                    <span>What {listing.brand} says vs. the building</span>
                </h4>
                <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                    {listing.checks.map((check) => (
                        <div key={check.id} className="rounded-xl border border-fg/5 bg-[#171c2b] p-3.5">
                            <div className="flex items-center justify-between gap-2">
                                <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-fg-2">{check.label}</span>
                                <span className={`rounded-sm border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.1em] ${CHECK_TONE[check.status] || CHECK_TONE.gap}`}>
                                    {LISTING_STATUS_LABEL[check.status]}
                                </span>
                            </div>
                            <p className="mt-1.5 text-[11px] leading-snug text-fg-3">
                                <span className="font-semibold text-fg-muted">Lists: </span>{check.listingSays}
                            </p>
                            <p className="mt-1 text-[11px] leading-snug text-fg-3">
                                <span className="font-semibold text-fg-muted">On site: </span>{check.onSite}
                            </p>
                        </div>
                    ))}
                </div>
                <p className="text-[10px] leading-relaxed text-fg-muted">
                    Read from{' '}
                    <a
                        href={listing.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-fg-3 underline decoration-fg/30 underline-offset-2 transition hover:text-fg"
                    >
                        {listing.sourceLabel}
                    </a>{' '}
                    on {capturedOn}. Rate, rating and sold-out state move daily, so treat this as a dated
                    snapshot, not a live feed. The fix list is in the remediation plan below.
                </p>
            </div>
        </div>
    );
}
