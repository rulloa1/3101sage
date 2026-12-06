import React, { useMemo, useState } from 'react';
import { availabilityGrid, isDirectSource, SOURCE_LABELS } from '../services/reservationService';

function localToday() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function shiftISO(iso, days) {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

function dayLabel(iso) {
    const d = new Date(`${iso}T12:00:00Z`);
    return {
        dow: d.toLocaleDateString('en-US', { weekday: 'narrow', timeZone: 'UTC' }),
        day: d.getUTCDate()
    };
}

// Rooms down the side, the next 14 nights across. One glance answers "can I
// sell suite 12 for Thursday?" and shows the nights to open on booking sites.
export default function AvailabilityGrid({ rooms, reservations }) {
    const [start, setStart] = useState(localToday);
    const [open, setOpen] = useState(true);
    const grid = useMemo(() => availabilityGrid(reservations, rooms, start, 14), [reservations, rooms, start]);

    if (!rooms.length) return null;

    return (
        <section className="rounded-xl border border-fg/[0.07] bg-shell-850" aria-label="Room availability">
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                <button type="button" onClick={() => setOpen(o => !o)} className="flex cursor-pointer items-center gap-2 text-left">
                    <i className={`fa-solid ${open ? 'fa-chevron-down' : 'fa-chevron-right'} text-[10px] text-fg-subtle`} aria-hidden="true"></i>
                    <span className="text-[12px] font-bold text-fg">Availability · next 14 nights</span>
                </button>
                {open && (
                    <div className="flex items-center gap-1.5 text-[11px]">
                        <button type="button" onClick={() => setStart(s => shiftISO(s, -7))} className="cursor-pointer rounded-md px-2 py-1 text-fg-muted hover:bg-fg/[0.06]">‹ Week</button>
                        <button type="button" onClick={() => setStart(localToday())} className="cursor-pointer rounded-md px-2 py-1 text-fg-muted hover:bg-fg/[0.06]">Today</button>
                        <button type="button" onClick={() => setStart(s => shiftISO(s, 7))} className="cursor-pointer rounded-md px-2 py-1 text-fg-muted hover:bg-fg/[0.06]">Week ›</button>
                    </div>
                )}
            </div>
            {open && (
                <div className="overflow-x-auto px-4 pb-4">
                    <table className="w-full border-separate border-spacing-[3px] text-[10.5px]">
                        <thead>
                            <tr>
                                <th className="sticky left-0 bg-shell-850 pr-2 text-left font-semibold text-fg-subtle">Suite</th>
                                {grid.dates.map(date => {
                                    const { dow, day } = dayLabel(date);
                                    return (
                                        <th key={date} className="min-w-[26px] text-center font-semibold text-fg-subtle">
                                            <div>{dow}</div><div className="tabular-nums text-fg-3">{day}</div>
                                        </th>
                                    );
                                })}
                            </tr>
                        </thead>
                        <tbody>
                            {grid.rows.map(({ room, nights }) => (
                                <tr key={room.id}>
                                    <td className="sticky left-0 bg-shell-850 pr-2 font-bold tabular-nums text-fg-2">{room.id}</td>
                                    {nights.map((r, i) => (
                                        <td
                                            key={grid.dates[i]}
                                            title={r ? `${r.guestName} · ${SOURCE_LABELS[r.source] || r.source} · ${r.checkIn} → ${r.checkOut}` : (room.status === 'maintenance' ? 'Out of order' : 'Open')}
                                            className={`h-6 rounded-[3px] ${
                                                r ? (isDirectSource(r.source) ? 'bg-emerald-500/45' : 'bg-blue-500/45')
                                                    : room.status === 'maintenance' ? 'bg-rose-500/25' : 'bg-fg/[0.05]'
                                            }`}
                                        ></td>
                                    ))}
                                </tr>
                            ))}
                            <tr>
                                <td className="sticky left-0 bg-shell-850 pr-2 pt-1 font-semibold text-fg-muted">Open</td>
                                {grid.free.map((n, i) => (
                                    <td key={grid.dates[i]} className={`pt-1 text-center font-bold tabular-nums ${n < 0 ? 'text-rose-400' : n === 0 ? 'text-amber-300' : 'text-fg-2'}`}>{n}</td>
                                ))}
                            </tr>
                        </tbody>
                    </table>
                    <div className="mt-2 flex flex-wrap gap-3 text-[10px] text-fg-muted">
                        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500/45 align-middle"></span>Direct</span>
                        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-blue-500/45 align-middle"></span>Booking site</span>
                        <span><span className="mr-1 inline-block h-2.5 w-2.5 rounded-sm bg-rose-500/25 align-middle"></span>Out of order</span>
                        <span>A red "Open" count means more bookings than rooms that night: overbooked.</span>
                    </div>
                </div>
            )}
        </section>
    );
}
