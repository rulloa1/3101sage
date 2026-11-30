import React, { useState, useEffect } from 'react';

const FIELD = 'w-full rounded-md border border-white/[0.1] bg-white/[0.04] p-2.5 text-xs font-medium text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-emerald-400/50 focus:bg-white/[0.06] focus:ring-2 focus:ring-emerald-500/20 [&_option]:bg-shell-850 [&_option]:text-slate-100';

export default function EarlyCheckinModal({
    isOpen,
    onClose,
    rooms,
    onConfirm,
    todayEarlyTotal
}) {
    const cleanRooms = rooms.filter(r => r.status === 'clean');
    const [selectedRoomId, setSelectedRoomId] = useState('');
    const [fee, setFee] = useState(25);
    const [guestName, setGuestName] = useState('');

    // Fresh form each time the dialog opens.
    useEffect(() => {
        if (!isOpen) return;
        setFee(25);
        setGuestName('');
        setSelectedRoomId(cleanRooms.length > 0 ? cleanRooms[0].id : '');
        // Only reset on open, not on every inventory change while typing.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen]);

    if (!isOpen) return null;

    // If the selected room stopped being clean, fall back to the first available one.
    const activeRoomId = cleanRooms.some(r => r.id === Number(selectedRoomId))
        ? Number(selectedRoomId)
        : (cleanRooms.length > 0 ? cleanRooms[0].id : '');

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!activeRoomId) return;
        onConfirm(activeRoomId, fee, guestName.trim());
        onClose();
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="early-checkin-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className="animate-scaleIn max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl border border-white/[0.08] bg-shell-850 p-6 shadow-rail">
                <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-emerald-400/20 bg-emerald-500/15 text-lg text-emerald-300">
                            <i className="fa-solid fa-hand-holding-dollar"></i>
                        </div>
                        <div>
                            <h3 id="early-checkin-title" className="font-display text-[21px] leading-none text-white">Early Check-In Monetizer</h3>
                            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">Immediate non-room profit generator</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close early check-in"
                        className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.07] hover:text-white"
                    >
                        <i className="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div className="flex items-center justify-between rounded-md border border-emerald-400/25 bg-emerald-500/10 px-3 py-2 text-[11px] font-bold text-emerald-200">
                    <span className="flex items-center gap-1.5">
                        <i className="fa-solid fa-receipt text-emerald-400"></i>
                        Collected today
                    </span>
                    <span className="font-mono text-sm">${Number(todayEarlyTotal || 0).toFixed(2)}</span>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                    <div>
                        <label htmlFor="early-room" className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                            Select Ready Clean Room
                        </label>
                        {cleanRooms.length === 0 ? (
                            <div className="rounded-md border border-rose-400/25 bg-rose-500/10 p-3 text-xs font-semibold text-rose-200">
                                No clean rooms available (turnover required before check-in)
                            </div>
                        ) : (
                            <select
                                id="early-room"
                                value={activeRoomId}
                                onChange={(e) => setSelectedRoomId(e.target.value)}
                                className={`${FIELD} font-semibold`}
                            >
                                {cleanRooms.map(r => (
                                    <option key={r.id} value={r.id}>
                                        Room {r.id} ({r.type} • Floor {r.floor}) — Clean &amp; Ready
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>

                    <div>
                        <span className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                            Early Fee Tier
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                            <button
                                type="button"
                                aria-pressed={fee === 25}
                                onClick={() => setFee(25)}
                                className={`flex cursor-pointer flex-col items-center rounded-lg border p-3 text-xs font-bold transition active:scale-95 ${
                                    fee === 25
                                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                                        : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:bg-white/[0.07]'
                                }`}
                            >
                                <span>$25.00</span>
                                <span className={`mt-0.5 text-[10px] font-normal ${fee === 25 ? 'text-emerald-300/80' : 'text-slate-500'}`}>Standard (1 PM – 2 PM)</span>
                            </button>
                            <button
                                type="button"
                                aria-pressed={fee === 35}
                                onClick={() => setFee(35)}
                                className={`flex cursor-pointer flex-col items-center rounded-lg border p-3 text-xs font-bold transition active:scale-95 ${
                                    fee === 35
                                        ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                                        : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:bg-white/[0.07]'
                                }`}
                            >
                                <span>$35.00</span>
                                <span className={`mt-0.5 text-[10px] font-normal ${fee === 35 ? 'text-emerald-300/80' : 'text-slate-500'}`}>Priority (before 1 PM)</span>
                            </button>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="early-guest" className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                            Guest Name / Reservation #
                        </label>
                        <input
                            id="early-guest"
                            type="text"
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            placeholder="e.g. John Smith / #48211"
                            className={FIELD}
                        />
                    </div>

                    <div className="flex justify-end gap-2 border-t border-white/[0.07] pt-3">
                        <button
                            type="button"
                            onClick={onClose}
                            className="cursor-pointer rounded-md px-3.5 py-2 text-[11px] font-semibold text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={cleanRooms.length === 0}
                            className="flex cursor-pointer items-center gap-1.5 rounded-md bg-emerald-600 px-4 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-emerald-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <i className="fa-solid fa-receipt"></i> <span>Collect ${fee} &amp; Issue Key</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
