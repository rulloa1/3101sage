import React, { useState } from 'react';
import { OYO_LOGO } from '../constants/brand';
import { OTA_LISTING, LISTING_CHECKS, LISTING_STATUS_LABEL } from '../constants/otaListing';
import hotelHeroBg from '../assets/hotel-hero-bg.jpg';
import hotelSuite from '../assets/hotel-suite.jpg';
import hotelPool from '../assets/hotel-pool.jpg';
import hotelFrontDeskParc from '../assets/hotel-front-desk-parc.jpg';
import hotelGarageEntrance from '../assets/hotel-garage-entrance.jpg';
import hotelNightExterior from '../assets/hotel-night-exterior.jpg';

export default function AuditView({ onOpenMemo }) {
    const [earlyPerDay, setEarlyPerDay] = useState(3);
    const [directPerMonth, setDirectPerMonth] = useState(8);
    const [minsSavedPerRoom, setMinsSavedPerRoom] = useState(12);

    // Dynamic Financial ROI Calculations
    const annualEarly = earlyPerDay * 25 * 365;
    const annualOtaSaved = Math.round(directPerMonth * 12 * 144 * 0.18);
    const annualHoursSaved = Math.round((minsSavedPerRoom * 30 * 365) / 60);
    const annualTotal = annualEarly + annualOtaSaved;
    const listingTotal = OTA_LISTING.price.from + OTA_LISTING.price.taxes;
    const capturedOn = new Date(`${OTA_LISTING.capturedAt}T12:00:00`).toLocaleDateString('en-US', {
        year: 'numeric', month: 'short', day: 'numeric'
    });

    return (
        // The owner audit report is designed as a dark, photo-led document, so
        // it keeps the dark palette whichever theme the dashboard is in.
        <div className="theme-dark-scope max-w-4xl mx-auto space-y-6">
            {/* Header Banner with Real Hotel Architecture Background */}
            <div className="relative overflow-hidden rounded-xl border border-ink-900/20 p-6 text-fg shadow-panel sm:p-8">
                <div 
                    className="absolute inset-0 bg-cover bg-center filter brightness-90 contrast-110"
                    style={{ backgroundImage: `url(${hotelHeroBg})` }}
                ></div>
                <div className="absolute inset-0 bg-gradient-to-r from-ink-950 via-ink-950/90 to-ink-900/60"></div>
                <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
                    <div className="max-w-xl">
                        <span className="rounded-sm border border-fg/20 bg-fg/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-brass-200 backdrop-blur-sm">
                            Property Operations & Brand Audit
                        </span>
                        <h2 className="mt-3 font-display text-[30px] leading-tight tracking-tight text-fg sm:text-[36px]">
                            3101 Sage Rd — Brand Conflict & Revenue Report
                        </h2>
                        <p className="mt-2 text-[12px] leading-relaxed text-fg-3 sm:text-[13px]">
                            Executive findings on listing fragmentation, OTA commission leakage, and operations turnover ROI for hotel ownership.
                        </p>
                        
                        {/* Executive Memo Launcher Button */}
                        {onOpenMemo && (
                            <div className="mt-4">
                                <button
                                    type="button"
                                    onClick={onOpenMemo}
                                    className="flex cursor-pointer items-center gap-2 rounded-md bg-[#f3eee2] px-4 py-2.5 text-[11px] font-semibold text-ink-900 shadow-sm transition hover:bg-[#fbf7ee] active:scale-[0.98]"
                                >
                                    <i className="fa-solid fa-file-contract text-sm"></i>
                                    <span>Open Executive Pitch Proposal (Print / PDF)</span>
                                    <i className="fa-solid fa-arrow-right text-[10px] ml-1"></i>
                                </button>
                            </div>
                        )}
                    </div>
                    <div className="rounded-lg border border-fg/15 bg-ink-950/60 p-4 text-center backdrop-blur-md">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brass-200">OTA Commission Rate</div>
                        <div className="mt-1.5 font-display text-[28px] leading-none text-rose-300">18% – 22%</div>
                        <div className="mt-1 text-[10px] text-fg-muted">Lost on 3rd party bookings</div>
                    </div>
                </div>
            </div>

            {/* 3-Way Brand Identity Mismatch Analysis */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                <div className="space-y-2.5 rounded-2xl border border-fg/10 bg-[#141924] p-5 shadow-xl">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-400">
                        <span>Physical Signage on Door</span>
                        <i className="fa-solid fa-door-open text-rose-400"></i>
                    </div>
                    <div className="font-display text-[21px] leading-tight text-fg">"PARC HOTEL"</div>
                    <p className="text-xs text-fg-3">The actual garage check-in entrance door is boldly labeled <strong className="text-fg">"PARC HOTEL"</strong> with drive-up front desk windows.</p>
                    <div className="text-[11px] font-semibold text-rose-300 bg-rose-500/10 border border-rose-500/30 px-2.5 py-1.5 rounded-lg">
                        ⚠️ OYO & OTA guests pull in and think they have the wrong hotel
                    </div>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-fg/10 bg-[#141924] p-5 shadow-xl">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-400">
                        <span>Franchise Network</span>
                        <i className="fa-solid fa-globe text-amber-400"></i>
                    </div>
                    <div className="font-display text-[21px] leading-tight text-fg">"OYO Hotel Houston Galleria"</div>
                    <p className="text-xs text-fg-3">Listed on OYO corporate app and Expedia network under official Property #90631.</p>
                    <div className="text-[11px] font-semibold text-amber-300 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1.5 rounded-lg">
                        ⚠️ Credit card chargebacks when bill name doesn't match entrance
                    </div>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-fg/10 bg-[#141924] p-5 shadow-xl">
                    <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-[0.16em] text-blue-400">
                        <span>OTA & Legacy Listings</span>
                        <i className="fa-brands fa-google text-blue-400"></i>
                    </div>
                    <div className="font-display text-[21px] leading-tight text-fg">"Stellar Stay / Galleria Garden"</div>
                    <p className="text-xs text-fg-3">Listed on Booking.com / Agoda as "Stellar Stay" with legacy Google Maps pins.</p>
                    <div className="text-[11px] font-semibold text-blue-300 bg-blue-500/10 border border-blue-500/30 px-2.5 py-1.5 rounded-lg">
                        ⚠️ Splits review volume (3.7★) and pays 18%–22% commission
                    </div>
                </div>
            </div>

            {/* LIVE OYO #90631 OTA METADATA CARD */}
            <div className="space-y-4 rounded-2xl border border-fg/10 bg-[#141924] p-6 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                        <div className="flex items-center justify-center rounded-xl border border-fg/10 bg-[#0d1017] px-3 py-2 shadow-sm">
                            <img src={OYO_LOGO} alt="OYO" className="h-6 w-auto object-contain" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h3 className="font-display text-[22px] leading-tight text-fg">OTA Channel Data (Property #90631)</h3>
                                <span className="rounded-sm border border-emerald-400/40 bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                                    Snapshot · {capturedOn}
                                </span>
                            </div>
                            <p className="text-[11px] text-fg-muted">3101 Sage Rd, Houston, TX 77056 • Galleria • 32 suites • 2 floors</p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <a 
                            href="https://www.oyorooms.com/us/" 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-fg/10 bg-[#1b2230] px-3 py-2 text-[11px] font-semibold text-fg-2 transition hover:bg-fg/10 hover:text-fg active:scale-[0.98]"
                            title="Browse OYO US National Portal"
                        >
                            <i className="fa-solid fa-globe text-rose-400 text-xs"></i>
                            <span>OYO US Portal</span>
                            <i className="fa-solid fa-arrow-up-right-from-square text-[10px] text-fg-muted"></i>
                        </a>
                        <a 
                            href="https://www.oyorooms.com/us/90631/?latitude=29.73487&longitude=-95.4666&locale=en" 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#d4af37] via-[#e5c05b] to-[#d4af37] px-3.5 py-2 text-[11px] font-bold text-slate-950 shadow-md transition hover:brightness-110 active:scale-[0.98]"
                            title="Open direct live listing for Property #90631"
                        >
                            <span>Open Property #90631</span>
                            <i className="fa-solid fa-arrow-up-right-from-square text-[10px]"></i>
                        </a>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="rounded-xl border border-fg/5 bg-[#171c2b] p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-muted">OTA Price</div>
                        <div className="text-base font-black text-rose-400 mt-0.5">${OTA_LISTING.price.from} <span className="text-[11px] font-medium text-fg-muted">/ night</span></div>
                        <div className="text-[10px] text-fg-muted mt-0.5">${listingTotal} after taxes ($${OTA_LISTING.price.was} base)</div>
                        {OTA_LISTING.soldOutOnCapture && (
                            <div className="mt-1 text-[10px] font-semibold text-amber-300">Sold out on capture date</div>
                        )}
                    </div>
                    <div className="rounded-xl border border-fg/5 bg-[#171c2b] p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-muted">Guest Rating</div>
                        <div className="text-base font-black text-amber-400 mt-0.5 flex items-center gap-1">
                            <i className="fa-solid fa-star text-amber-400 text-xs"></i> {OTA_LISTING.rating} <span className="text-[11px] font-medium text-fg-muted">/ 5.0</span>
                        </div>
                        <div className="text-[10px] text-fg-muted mt-0.5">{OTA_LISTING.ratingCount} ratings · {OTA_LISTING.ratingLabel}</div>
                    </div>
                    <div className="rounded-xl border border-fg/5 bg-[#171c2b] p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-muted">Hours Policy</div>
                        <div className="text-xs font-black text-fg mt-1">Check-in: {OTA_LISTING.policy.checkIn}</div>
                        <div className="text-[11px] font-bold text-fg-3">Checkout: {OTA_LISTING.policy.checkOut}</div>
                    </div>
                    <div className="rounded-xl border border-fg/5 bg-[#171c2b] p-3">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-muted">Suite Mix</div>
                        <ul className="text-[11px] font-bold text-fg-2 mt-1 space-y-0.5 list-disc list-inside">
                            {OTA_LISTING.roomTypes.map(roomType => (
                                <li key={roomType.name}>{roomType.name} <span className="font-medium text-fg-muted">{roomType.size}</span></li>
                            ))}
                        </ul>
                        <div className="mt-1 text-[10px] text-fg-muted">As named on the listing</div>
                    </div>
                </div>

                {/* What the listing claims, checked against the building */}
                <div className="space-y-3 border-t border-fg/10 pt-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="flex items-center gap-2 font-display text-[18px] leading-tight text-fg">
                            <i className="fa-solid fa-clipboard-check text-[14px] text-amber-400"></i>
                            <span>Listing audit — what the page says vs. the building</span>
                        </h4>
                        <a
                            href={OTA_LISTING.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-[10.5px] font-semibold text-fg-muted underline decoration-fg/30 underline-offset-2 transition hover:text-fg"
                        >
                            Read the listing yourself
                        </a>
                    </div>
                    <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
                        {LISTING_CHECKS.map(check => {
                            const tone = check.status === 'match'
                                ? 'border-emerald-400/30 bg-emerald-500/10 text-emerald-300'
                                : check.status === 'wrong'
                                    ? 'border-rose-400/30 bg-rose-500/10 text-rose-300'
                                    : 'border-amber-400/30 bg-amber-500/10 text-amber-300';
                            return (
                                <div key={check.id} className="rounded-xl border border-fg/5 bg-[#171c2b] p-3.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-fg-2">{check.label}</span>
                                        <span className={`rounded-sm border px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.1em] ${tone}`}>
                                            {LISTING_STATUS_LABEL[check.status]}
                                        </span>
                                    </div>
                                    <p className="mt-1.5 text-[11px] leading-snug text-fg-3">
                                        <span className="font-semibold text-fg-muted">OYO lists: </span>{check.listingSays}
                                    </p>
                                    <p className="mt-1 text-[11px] leading-snug text-fg-3">
                                        <span className="font-semibold text-fg-muted">On site: </span>{check.onSite}
                                    </p>
                                </div>
                            );
                        })}
                    </div>
                    <p className="text-[10px] leading-relaxed text-fg-muted">
                        Read from <span className="text-fg-3">{OTA_LISTING.sourceUrl.replace('https://www.', '')}</span> on {capturedOn}.
                        Rate, rating and sold-out state move daily, so treat this as a dated snapshot, not a live feed.
                        The fix list is in the remediation plan below.
                    </p>
                </div>
            </div>

            {/* PROPERTY PHOTO SHOWCASE (ACTUAL 3101 SAGE PHOTOGRAPHY) */}
            <div className="space-y-5 rounded-2xl border border-fg/10 bg-[#141924] p-6 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <span className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-amber-400">
                            <i className="fa-solid fa-camera"></i>
                            <span>Verified Property Visual Assets</span>
                        </span>
                        <h3 className="font-display text-[22px] leading-tight text-fg">Actual 3101 Sage Rd Photography (On-Site & OYO #90631)</h3>
                    </div>
                    <span className="flex items-center gap-1.5 rounded-sm border border-emerald-400/40 bg-emerald-500/20 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-emerald-300">
                        <i className="fa-solid fa-circle-check text-emerald-400"></i>
                        <span>On-Site Field Inspection & Channel Verified</span>
                    </span>
                </div>

                {/* Ground Arrival & Physical Door Signage (The Brand Conflict Proof) */}
                <div>
                    <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-rose-400">
                        <i className="fa-solid fa-triangle-exclamation"></i>
                        <span>Physical Arrival Evidence — Garage Front Desk Signage</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {/* Parc Hotel Check-in Door */}
                        <div className="group relative h-60 overflow-hidden rounded-xl border border-rose-500/40 shadow-xl">
                            <div 
                                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
                                style={{ backgroundImage: `url(${hotelFrontDeskParc})` }}
                            ></div>
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/40 to-transparent"></div>
                            <div className="absolute bottom-3.5 left-3.5 right-3.5 text-fg">
                                <span className="flex w-max items-center gap-1 rounded-sm bg-rose-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white">
                                    <i className="fa-solid fa-magnifying-glass"></i> Physical Door Evidence
                                </span>
                                <h4 className="mt-1.5 font-display text-[18px] leading-snug text-fg">Garage Front Desk Door ("PARC HOTEL")</h4>
                                <p className="mt-0.5 text-[10.5px] leading-snug text-fg-3">
                                    Physical entrance door is boldly signed <strong className="text-fg">"PARC HOTEL"</strong> alongside drive-up office service windows & red geometric accent wall.
                                </p>
                            </div>
                        </div>

                        {/* Covered Garage Entrance */}
                        <div className="group relative h-60 overflow-hidden rounded-xl border border-fg/10 shadow-xl">
                            <div 
                                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
                                style={{ backgroundImage: `url(${hotelGarageEntrance})` }}
                            ></div>
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/40 to-transparent"></div>
                            <div className="absolute bottom-3.5 left-3.5 right-3.5 text-fg">
                                <span className="w-max rounded-sm bg-[#171c2b] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-fg">
                                    Ground Operations
                                </span>
                                <h4 className="mt-1.5 font-display text-[18px] leading-snug text-fg">Covered Garage Drive-In Entrance</h4>
                                <p className="mt-0.5 text-[10.5px] leading-snug text-fg-3">
                                    Driveway entry with speed limit 5 MPH safety lanes leading directly into the covered front desk check-in bay.
                                </p>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Building Architecture & Guest Amenities */}
                <div className="pt-2">
                    <div className="mb-2 flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-muted">
                        <i className="fa-solid fa-hotel"></i>
                        <span>Property Facade & Guest Amenities</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                        {/* Night Exterior & Outdoor Lounge Photo */}
                        <div className="group relative h-52 overflow-hidden rounded-xl border border-fg/10 shadow-xl">
                            <div 
                                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
                                style={{ backgroundImage: `url(${hotelNightExterior})` }}
                            ></div>
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent"></div>
                            <div className="absolute bottom-3 left-3 right-3 text-fg">
                                <span className="rounded-sm bg-amber-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white">
                                    Night Arrival & Lounge
                                </span>
                                <h4 className="mt-1 font-display text-[15px] leading-snug text-fg">Sage Rd Night Arrival</h4>
                                <p className="text-[10.5px] text-fg-3">Porte-cochère gate & illuminated patio lounge</p>
                            </div>
                        </div>

                        {/* Facade Photo */}
                        <div className="group relative h-52 overflow-hidden rounded-xl border border-fg/10 shadow-xl">
                            <div 
                                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
                                style={{ backgroundImage: `url(${hotelHeroBg})` }}
                            ></div>
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent"></div>
                            <div className="absolute bottom-3 left-3 right-3 text-fg">
                                <span className="rounded-sm bg-amber-500 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-950 font-bold">
                                    Day Exterior
                                </span>
                                <h4 className="mt-1 font-display text-[15px] leading-snug text-fg">3101 Sage Rd Facade</h4>
                                <p className="text-[10.5px] text-fg-3">Front entrance driveway & guest parking</p>
                            </div>
                        </div>

                        {/* Suite Photo */}
                        <div className="group relative h-52 overflow-hidden rounded-xl border border-fg/10 shadow-xl">
                            <div 
                                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
                                style={{ backgroundImage: `url(${hotelSuite})` }}
                            ></div>
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent"></div>
                            <div className="absolute bottom-3 left-3 right-3 text-fg">
                                <span className="rounded-sm bg-[#171c2b] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-fg">
                                    Guest Suite
                                </span>
                                <h4 className="mt-1 font-display text-[15px] leading-snug text-fg">Actual Room Suite Interior</h4>
                                <p className="text-[10.5px] text-fg-3">2 Queen & 1 Queen suites with kitchen</p>
                            </div>
                        </div>

                        {/* Pool Photo */}
                        <div className="group relative h-52 overflow-hidden rounded-xl border border-fg/10 shadow-xl">
                            <div 
                                className="absolute inset-0 bg-cover bg-center transition-transform duration-500 group-hover:scale-105"
                                style={{ backgroundImage: `url(${hotelPool})` }}
                            ></div>
                            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/30 to-transparent"></div>
                            <div className="absolute bottom-3 left-3 right-3 text-fg">
                                <span className="rounded-sm bg-emerald-600 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-white">
                                    Courtyard Pool
                                </span>
                                <h4 className="mt-1 font-display text-[15px] leading-snug text-fg">Outdoor Swimming Pool</h4>
                                <p className="text-[10.5px] text-fg-3">Recreation courtyard for guests</p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Action Plan to Hand to Owner */}
            <div className="space-y-4 rounded-2xl border border-fg/10 bg-[#141924] p-6 shadow-xl">
                <h3 className="flex items-center gap-2 font-display text-[22px] leading-tight text-fg">
                    <i className="fa-solid fa-list-check text-[16px] text-emerald-400"></i> Remediation Plan for Ownership
                </h3>
                <div className="space-y-3 text-xs sm:text-sm">
                    <div className="flex items-start gap-3 rounded-xl bg-[#171c2b] border border-fg/5 p-3.5">
                        <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-slate-950">1</span>
                        <div>
                            <strong className="text-fg">Bridge Garage Signage & Consolidate Google Business Profile:</strong>
                            <p className="text-fg-3 text-xs mt-0.5">Add an OYO brand plaque alongside the physical <em className="text-fg">"PARC HOTEL"</em> garage door, and unify Google Maps into one verified listing: <em className="text-fg">"Parc Hotel & Suites, an OYO Hotel - Houston Galleria"</em>. This unifies all review stars and ends lost arrivals.</p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3 rounded-xl bg-[#171c2b] border border-fg/5 p-3.5">
                        <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-slate-950">2</span>
                        <div>
                            <strong className="text-fg">Sync Merchant Billing & OTA Channel Manager:</strong>
                            <p className="text-fg-3 text-xs mt-0.5">Align Booking.com, Expedia, and credit card merchant terminal descriptors to <em className="text-fg">"PARC HOTEL / OYO 90631"</em> so guest credit card statements match the physical door, stopping chargebacks before they happen.</p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3 rounded-xl bg-[#171c2b] border border-fg/5 p-3.5">
                        <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-slate-950">3</span>
                        <div>
                            <strong className="text-fg">Deploy RoomSync for Turnover:</strong>
                            <p className="text-fg-3 text-xs mt-0.5">Give housekeepers 1-tap English/Spanish status buttons to eliminate 20+ daily phone calls to the desk.</p>
                        </div>
                    </div>
                    <div className="flex items-start gap-3 rounded-xl bg-[#171c2b] border border-fg/5 p-3.5">
                        <span className="mt-0.5 flex h-6 w-6 flex-shrink-0 items-center justify-center rounded-full bg-amber-400 text-[11px] font-bold text-slate-950">4</span>
                        <div>
                            <strong className="text-fg">Correct the OYO listing copy:</strong>
                            <p className="text-fg-3 text-xs mt-0.5">
                                Ask the OYO account manager for four edits: add the desk line +1 (844) 266-5696 to the listing,
                                replace “a 10-minute drive from the Galleria” with the real half-mile, rename the room types to the
                                suites the desk actually sells, and drop the “King Sized Bed” tag from every 150 sq ft room.
                                These cost nothing and are the only fixes on this page that reach the guest before they arrive.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Printable Memorandum Action Banner */}
                {onOpenMemo && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-fg/5 bg-[#171c2b] p-4">
                        <div>
                            <h4 className="flex items-center gap-1.5 text-[11px] font-semibold text-fg">
                                <i className="fa-solid fa-file-pdf text-amber-400"></i>
                                <span>Presenting to Hotel Ownership?</span>
                            </h4>
                            <p className="text-[11px] text-fg-muted mt-0.5">Generate a formal, print-ready 1-page proposal memo with financial ROI tables and photo evidence.</p>
                        </div>
                        <button
                            type="button"
                            onClick={onOpenMemo}
                            className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-gradient-to-r from-[#d4af37] via-[#e5c05b] to-[#d4af37] px-4 py-2 text-[11px] font-bold text-slate-950 shadow-md transition hover:brightness-110 active:scale-[0.98]"
                        >
                            <i className="fa-solid fa-print"></i>
                            <span>View & Print Proposal Memo</span>
                        </button>
                    </div>
                )}
            </div>

            {/* INTERACTIVE OWNER ROI & BUSINESS VALUE CALCULATOR */}
            <div className="relative space-y-6 overflow-hidden rounded-xl border border-ink-900/30 bg-ink-950 p-6 text-white shadow-panel sm:p-8">
                <div 
                    className="absolute inset-0 bg-cover bg-center opacity-15 filter blur-xs"
                    style={{ backgroundImage: `url(${hotelHeroBg})` }}
                ></div>
                <div className="absolute inset-0 bg-gradient-to-br from-ink-950 via-ink-950/95 to-ink-900/90"></div>

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-fg/10 pb-4">
                    <div>
                        <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-brass-300">
                            <i className="fa-solid fa-calculator"></i>
                            <span>Financial Impact Calculator for 3101 Sage</span>
                        </div>
                        <h3 className="mt-1 font-display text-[24px] leading-tight text-fg">Projected Annual Profit & Savings</h3>
                    </div>
                    <span className="rounded-sm border border-emerald-400/25 bg-emerald-400/10 px-2 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
                        ROI: Immediate
                    </span>
                </div>

                {/* Calculator Controls */}
                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="rounded-lg border border-fg/10 bg-fg/[0.04] p-4">
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-muted">Early Check-ins Monetized / Day</label>
                        <div className="flex items-center gap-3">
                            <input 
                                type="range" 
                                min="1" 
                                max="8" 
                                value={earlyPerDay} 
                                onChange={(e) => setEarlyPerDay(parseInt(e.target.value, 10))}
                                className="w-full accent-amber-500 cursor-pointer" 
                            />
                            <span className="min-w-[28px] text-right font-display text-[20px] leading-none text-brass-300">{earlyPerDay}</span>
                        </div>
                        <p className="mt-1 text-[10px] text-fg-muted">At $25 standard early fee</p>
                    </div>

                    <div className="rounded-lg border border-fg/10 bg-fg/[0.04] p-4">
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-muted">Direct Repeat Bookings / Month</label>
                        <div className="flex items-center gap-3">
                            <input 
                                type="range" 
                                min="2" 
                                max="25" 
                                value={directPerMonth} 
                                onChange={(e) => setDirectPerMonth(parseInt(e.target.value, 10))}
                                className="w-full accent-indigo-400 cursor-pointer" 
                            />
                            <span className="min-w-[28px] text-right font-display text-[20px] leading-none text-sky-300">{directPerMonth}</span>
                        </div>
                        <p className="mt-1 text-[10px] text-fg-muted">Bypassing 18% OTA commission</p>
                    </div>

                    <div className="rounded-lg border border-fg/10 bg-fg/[0.04] p-4">
                        <label className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-muted">Minutes Saved per Room Clean</label>
                        <div className="flex items-center gap-3">
                            <input 
                                type="range" 
                                min="5" 
                                max="20" 
                                value={minsSavedPerRoom} 
                                onChange={(e) => setMinsSavedPerRoom(parseInt(e.target.value, 10))}
                                className="w-full accent-emerald-400 cursor-pointer" 
                            />
                            <span className="min-w-[28px] text-right font-display text-[20px] leading-none text-emerald-300">{minsSavedPerRoom}m</span>
                        </div>
                        <p className="mt-1 text-[10px] text-fg-muted">Reduced phone tag & checks</p>
                    </div>
                </div>

                {/* Dynamic Results Grid */}
                <div className="relative z-10 grid grid-cols-1 sm:grid-cols-4 gap-3.5 pt-2">
                    <div className="rounded-lg border border-fg/10 bg-fg/[0.03] p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-brass-300/90">Annual Early Check-In Revenue</div>
                        <div className="mt-1 font-display text-[26px] leading-none text-brass-200">+${annualEarly.toLocaleString()}</div>
                        <div className="text-[10px] text-fg-muted mt-0.5">Pure found profit</div>
                    </div>

                    <div className="rounded-lg border border-fg/10 bg-fg/[0.03] p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-sky-300/90">Annual OTA Commission Saved</div>
                        <div className="mt-1 font-display text-[26px] leading-none text-sky-200">+${annualOtaSaved.toLocaleString()}</div>
                        <div className="text-[10px] text-fg-muted mt-0.5">Kept in property bank</div>
                    </div>

                    <div className="rounded-lg border border-fg/10 bg-fg/[0.03] p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300/90">Housekeeping Hours Saved</div>
                        <div className="mt-1 font-display text-[26px] leading-none text-emerald-200">{annualHoursSaved.toLocaleString()} hrs</div>
                        <div className="text-[10px] text-fg-muted mt-0.5">Faster 3PM check-in readiness</div>
                    </div>

                    <div className="rounded-lg border border-brass-400/40 bg-brass-400/[0.08] p-4">
                        <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-brass-200">Total Net Impact / Year</div>
                        <div className="mt-1 font-display text-[26px] leading-none text-fg">+${annualTotal.toLocaleString()}</div>
                        <div className="mt-0.5 text-[10px] font-medium text-brass-200/90">Payback period: Instant</div>
                    </div>
                </div>
            </div>
        </div>
    );
}
