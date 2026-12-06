import React, { useState, useEffect } from 'react';
import { getStatusConfig } from '../constants/i18n';
import { todayCheckouts, formatElapsed } from '../services/checkoutService';

export default function CheckoutLog({ log, rooms, currentLang, onClear }) {
    const [open, setOpen] = useState(false);
    const [, setTick] = useState(0);

    // Refresh elapsed times every 60 seconds
    useEffect(() => {
        const id = setInterval(() => setTick(t => t + 1), 60000);
        const spanish = currentLang === 'es';
    const roomsById = new Map(rooms.map(room => [String(room.id), room]));

    return () => clearInterval(id);
    }, []);

    const entries = todayCheckouts(log).slice().reverse(); // newest first

    if (entries.length === 0) return null;

    return (
        <div className="overflow-hidden rounded-xl border border-fg/[0.07] bg-shell-850">
            {/* Header row — click to collapse */}
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(o => !o)}
                className="flex w-full cursor-pointer items-center justify-between px-4 py-3 transition hover:bg-fg/[0.03]"
            >
                <div className="flex items-center gap-2.5">
                    <i className="fa-solid fa-right-from-bracket text-[10px] text-fg-subtle" aria-hidden="true"></i>
                    <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-fg-2">{spanish ? 'Salidas de hoy' : "Today’s checkouts"}</span>
                    <span className="rounded-md border border-fg/10 bg-fg/[0.06] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-fg-3">
                        {entries.length}
                    </span>
                </div>
                <i className={`fa-solid fa-chevron-${open ? 'up' : 'down'} text-[10px] text-fg-subtle`} aria-hidden="true"></i>
            </button>

            {open && (
                <div className="border-t border-fg/[0.06]">
                    <div className="max-h-72 divide-y divide-fg/[0.05] overflow-y-auto">
                        {entries.map(entry => {
                            const room = roomsById.get(String(entry.roomId));
                            const status = room ? getStatusConfig(room.status, currentLang).label
                                : (spanish ? 'Habitación no disponible' : 'Room unavailable');
                            return (
                                <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 transition hover:bg-fg/[0.03]">
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-md bg-fg/[0.08]">
                                            <span className="text-[13px] font-extrabold leading-none tabular-nums text-fg">{entry.roomId}</span>
                                        </div>
                                        <div className="min-w-0">
                                            <div className="truncate text-[11.5px] font-semibold text-fg">
                                                {entry.guestName || (spanish ? 'Huésped' : 'Guest')}
                                            </div>
                                            <div className="truncate text-[10px] font-medium text-fg-subtle">
                                                {entry.roomType} &middot; {spanish ? 'Piso' : 'Floor'} {entry.floor}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="rounded-full border border-fg/15 px-2 py-0.5 text-right text-xs font-semibold text-fg-2">
                                            {status}
                                        </span>
                                        <span className="text-[10px] font-medium tabular-nums text-fg-subtle">
                                            {formatElapsed(entry.timestamp)}
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>

                    {onClear && (
                        <div className="flex justify-end border-t border-fg/[0.06] px-4 py-2">
                            <button
                                type="button"
                                onClick={onClear}
                                className="flex cursor-pointer items-center gap-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-subtle transition hover:text-rose-300"
                            >
                                <i className="fa-solid fa-trash-can text-[10px]" aria-hidden="true"></i>
                                <span>{spanish ? 'Borrar registro de hoy' : "Clear today’s log"}</span>
                            </button>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
