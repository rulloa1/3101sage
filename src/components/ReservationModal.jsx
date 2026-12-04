import React, { useState, useEffect } from 'react';

const FIELD = 'w-full rounded-md border border-white/[0.1] bg-white/[0.04] p-2.5 text-xs font-medium text-slate-100 placeholder:text-slate-500 outline-none transition focus:border-brand-500/50 focus:bg-white/[0.06] focus:ring-2 focus:ring-brand-500/20 [&_option]:bg-shell-850 [&_option]:text-slate-100';
const LABEL = 'mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400';

function localDateISO(daysAhead = 0) {
    const date = new Date();
    date.setDate(date.getDate() + daysAhead);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export default function ReservationModal({
    isOpen,
    reservation,
    rooms,
    dict,
    onClose,
    onSubmit
}) {
    const isEdit = Boolean(reservation && reservation.id);
    const [guestName, setGuestName] = useState('');
    const [phone, setPhone] = useState('');
    const [roomId, setRoomId] = useState('');
    const [checkIn, setCheckIn] = useState(localDateISO());
    const [checkOut, setCheckOut] = useState(localDateISO(1));
    const [error, setError] = useState(null);
    const [rate, setRate] = useState(132);
    const [source, setSource] = useState('direct');
    const [notes, setNotes] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        const r = reservation || {};
        setGuestName(r.guestName || '');
        setPhone(r.phone || '');
        setRoomId(r.roomId != null ? String(r.roomId) : '');
        setCheckIn(r.checkIn || localDateISO());
        setCheckOut(r.checkOut || localDateISO(1));
        setError(null);
        setRate(Number.isFinite(r.rate) && r.rate > 0 ? r.rate : 132);
        setSource(r.source || 'direct');
        setNotes(r.notes || '');
    }, [isOpen, reservation]);

    if (!isOpen) return null;

    const handleSubmit = (e) => {
        e.preventDefault();
        if (!guestName.trim()) return;
        const validationError = onSubmit({
            guestName: guestName.trim(),
            phone: phone.trim(),
            roomId: roomId ? Number(roomId) : null,
            checkIn,
            checkOut,
            rate: Number(rate) || 0,
            source,
            notes: notes.trim()
        });
        if (validationError) {
            setError(validationError);
            return;
        }
        onClose();
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="reservation-modal-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className="animate-scaleIn max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl border border-white/[0.08] bg-shell-850 p-6 shadow-rail">
                <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-brand-500/20 bg-brand-500/15 text-lg text-brand-300">
                            <i className="fa-solid fa-calendar-check"></i>
                        </div>
                        <div>
                            <h3 id="reservation-modal-title" className="font-display text-[21px] leading-none text-white">
                                {isEdit ? dict.resEditTitle : dict.resNewTitle}
                            </h3>
                            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500">{dict.resSubtitle}</p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={dict.clearFilters}
                        className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.07] hover:text-white"
                    >
                        <i className="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3">
                    <div>
                        <label htmlFor="res-guest" className={LABEL}>{dict.resGuestName}</label>
                        <input
                            id="res-guest" type="text" value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            placeholder="e.g. John Smith" required
                            className={FIELD}
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label htmlFor="res-phone" className={LABEL}>{dict.resPhone}</label>
                            <input
                                id="res-phone" type="tel" value={phone}
                                onChange={(e) => setPhone(e.target.value)}
                                placeholder="(555) 555-0100"
                                className={FIELD}
                            />
                        </div>
                        <div>
                            <label htmlFor="res-room" className={LABEL}>{dict.resRoom}</label>
                            <select id="res-room" value={roomId} onChange={(e) => setRoomId(e.target.value)} disabled={reservation?.status === 'checked-in'} className={`${FIELD} font-semibold disabled:opacity-60`}>
                                <option value="">{dict.resUnassigned}</option>
                                {rooms.map(r => (
                                    <option key={r.id} value={r.id}>{dict.suiteLabel} {r.id} &middot; {r.type}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label htmlFor="res-checkin" className={LABEL}>{dict.resCheckIn}</label>
                            <input id="res-checkin" type="date" value={checkIn} onChange={(e) => setCheckIn(e.target.value)} className={FIELD} />
                        </div>
                        <div>
                            <label htmlFor="res-checkout" className={LABEL}>{dict.resCheckOut}</label>
                            <input id="res-checkout" type="date" value={checkOut} min={checkIn} onChange={(e) => setCheckOut(e.target.value)} className={FIELD} />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                        <div>
                            <label htmlFor="res-rate" className={LABEL}>{dict.resRate}</label>
                            <div className="relative">
                                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500">$</span>
                                <input
                                    id="res-rate" type="number" min="0" step="1" value={rate}
                                    onChange={(e) => setRate(e.target.value)}
                                    className={`${FIELD} pl-6`}
                                />
                            </div>
                        </div>
                        <div>
                            <span className={LABEL}>{dict.resSource}</span>
                            <div className="grid grid-cols-2 gap-1.5">
                                <button
                                    type="button" aria-pressed={source === 'direct'}
                                    onClick={() => setSource('direct')}
                                    className={`cursor-pointer rounded-md border px-2 py-2.5 text-[11px] font-bold transition ${
                                        source === 'direct' ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200' : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:bg-white/[0.07]'
                                    }`}
                                >
                                    {dict.resSourceDirect}
                                </button>
                                <button
                                    type="button" aria-pressed={source === 'oyo'}
                                    onClick={() => setSource('oyo')}
                                    className={`cursor-pointer rounded-md border px-2 py-2.5 text-[11px] font-bold transition ${
                                        source === 'oyo' ? 'border-brand-400/60 bg-brand-500/15 text-brand-200' : 'border-white/[0.08] bg-white/[0.04] text-slate-300 hover:bg-white/[0.07]'
                                    }`}
                                >
                                    OYO
                                </button>
                            </div>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="res-notes" className={LABEL}>{dict.resNotes}</label>
                        <input
                            id="res-notes" type="text" value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            placeholder={dict.resNotesPlaceholder}
                            className={FIELD}
                        />
                    </div>

                    {reservation?.status === 'checked-in' && <p className="text-xs text-slate-400">{dict.resInHouseRoomLocked}</p>}
                    {error && <p role="alert" className="rounded-md border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200">{dict[error]}</p>}
                    <div className="flex justify-end gap-2 border-t border-white/[0.07] pt-3">
                        <button type="button" onClick={onClose} className="cursor-pointer rounded-md px-3.5 py-2 text-[11px] font-semibold text-slate-400 transition hover:bg-white/[0.06] hover:text-white">
                            {dict.resDialogCancel}
                        </button>
                        <button type="submit" className="flex cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-4 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-brand-500 active:scale-[0.98]">
                            <i className="fa-solid fa-floppy-disk"></i> <span>{isEdit ? dict.resSave : dict.resCreate}</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
