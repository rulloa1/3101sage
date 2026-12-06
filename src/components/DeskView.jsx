import React, { useState } from 'react';
import { getStatusConfig } from '../constants/i18n';

/** When the guest scanned their room card, in the desk's own clock. */
function signedInTime(at, lang) {
    const value = Number(at);
    if (!Number.isFinite(value) || value <= 0) return '';
    return new Date(value).toLocaleTimeString(lang === 'es' ? 'es-US' : 'en-US', { hour: 'numeric', minute: '2-digit' });
}

function getCleaningMinutes(startedAt) {
    if (!startedAt) return null;
    const elapsedMs = Date.now() - startedAt;
    return Math.max(1, Math.floor(elapsedMs / 60000));
}

const THEME = {
    clean: {
        border: 'border-emerald-500/55',
        pill: 'border-emerald-400/50 bg-black/55 text-emerald-300',
        glow: 'hover:shadow-[0_18px_40px_-26px_rgba(16,185,129,0.75)]',
    },
    cleaning: {
        border: 'border-amber-500/55',
        pill: 'border-amber-400/50 bg-black/55 text-amber-300',
        glow: 'hover:shadow-[0_18px_40px_-26px_rgba(245,158,11,0.75)]',
    },
    dirty: {
        border: 'border-rose-500/55',
        pill: 'border-rose-400/50 bg-black/55 text-rose-300',
        glow: 'hover:shadow-[0_18px_40px_-26px_rgba(244,63,94,0.75)]',
    },
    occupied: {
        border: 'border-blue-500/55',
        pill: 'border-blue-400/50 bg-black/55 text-blue-300',
        glow: 'hover:shadow-[0_18px_40px_-26px_rgba(59,130,246,0.75)]',
    },
    dnd: {
        border: 'border-violet-500/55',
        pill: 'border-violet-400/50 bg-black/55 text-violet-300',
        glow: 'hover:shadow-[0_18px_40px_-26px_rgba(139,92,246,0.75)]',
    },
    maintenance: {
        border: 'border-violet-500/55',
        pill: 'border-violet-400/50 bg-black/55 text-violet-300',
        glow: 'hover:shadow-[0_18px_40px_-26px_rgba(139,92,246,0.75)]',
    },
};

const ACTION_BASE =
    'flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-2 text-[11.5px] font-bold transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2';
const AMBER = `${ACTION_BASE} bg-amber-500 text-[#231500] hover:bg-amber-400 focus-visible:ring-amber-300`;
const BLUE = `${ACTION_BASE} bg-blue-600 text-white hover:bg-blue-500 focus-visible:ring-blue-300`;
const GREEN = `${ACTION_BASE} bg-emerald-600 text-white hover:bg-emerald-500 focus-visible:ring-emerald-300`;
const ROSE = `${ACTION_BASE} border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 focus-visible:ring-rose-400`;
const ICON_BUTTON =
    'flex cursor-pointer items-center justify-center rounded-lg border border-fg/10 bg-fg/[0.04] px-2.5 py-2 text-fg-muted transition hover:border-fg/25 hover:text-fg active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70';

export default function DeskView({
    rooms,
    currentLang,
    dict,
    onChangeStatus,
    onOpenQc,
    onOpenEdit,
    onCheckout
}) {
    const [confirmingCheckoutId, setConfirmingCheckoutId] = useState(null);
    const [guestName, setGuestName] = useState('');

    if (rooms.length === 0) {
        return null;
    }

    const handleCheckoutConfirm = (roomId) => {
        onCheckout(roomId, guestName.trim());
        setConfirmingCheckoutId(null);
        setGuestName('');
    };

    const handleCheckoutCancel = () => {
        setConfirmingCheckoutId(null);
        setGuestName('');
    };

    return (
        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {rooms.map((room, index) => {
                const cfg = getStatusConfig(room.status, currentLang);
                const theme = THEME[room.status] || THEME.maintenance;
                const cleaningMins = room.status === 'cleaning' ? getCleaningMinutes(room.cleaningStartedAt) : null;
                const isDirty = room.status === 'dirty';
                const isCleaning = room.status === 'cleaning';
                const isConfirming = confirmingCheckoutId === room.id;

                return (
                    <article
                        key={room.id}
                        style={{ animationDelay: `${Math.min(index, 12) * 25}ms` }}
                        className="room-card animate-cardIn flex flex-col overflow-hidden rounded-lg border border-fg/[0.09] bg-shell-850 transition-colors hover:border-fg/20"
                    >
                        <div className="relative h-[82px] shrink-0">

                            <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-2.5">
                                <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] backdrop-blur-sm ${theme.pill} ${isCleaning ? 'pulse-live' : ''}`}>
                                    <span className="h-1 w-1 rounded-full bg-current" aria-hidden="true"></span>
                                    {cfg.label}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => onOpenEdit(room.id)}
                                    aria-label={`${dict.editRoom} ${room.id}`}
                                    title={dict.editRoom}
                                    className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-fg/15 bg-black/45 text-fg-3 backdrop-blur-sm transition hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                                >
                                    <i className="fa-solid fa-ellipsis text-[11px]" aria-hidden="true"></i>
                                </button>
                            </div>

                            <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 px-3 pb-2">
                                <h3 className="text-[21px] font-extrabold leading-none tracking-tight text-fg">
                                    <span className="mr-1.5 text-[9px] font-bold uppercase tracking-[0.14em] text-fg-muted">{dict.suiteLabel}</span>
                                    {room.id}
                                </h3>
                                {cleaningMins && (
                                    <span className="rounded-md border border-amber-400/40 bg-black/50 px-1.5 py-0.5 text-[9.5px] font-bold tabular-nums text-amber-300 backdrop-blur-sm">
                                        {cleaningMins} min
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex flex-1 flex-col gap-1.5 px-3 pb-2.5 pt-1">
                            <p className="flex flex-wrap items-center gap-x-1.5 text-[10.5px] font-semibold text-fg-muted">
                                <span>{dict.floorLabel} {room.floor}</span>
                                {room.wing && (<><span aria-hidden="true">·</span><span>{room.wing}</span></>)}
                                <span aria-hidden="true">·</span>
                                <span>{room.type}</span>
                            </p>

                            {room.signedInAt ? (
                                <p className="inline-flex items-center gap-1.5 self-start rounded-md border border-emerald-400/35 bg-emerald-500/10 px-1.5 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.06em] text-emerald-300">
                                    <i className="fa-solid fa-door-open text-[9px]" aria-hidden="true"></i>
                                    {dict.signedIn} {signedInTime(room.signedInAt, currentLang)}
                                </p>
                            ) : null}

                            <p className={`text-[10.5px] leading-relaxed ${room.notes ? 'text-fg-3' : 'italic text-fg-subtle'}`}>
                                {room.notes || dict.noNotes}
                            </p>
                        </div>

                        <div className="px-2.5 pb-2.5">
                            {isConfirming ? (
                                <div className="space-y-1.5">
                                    <input
                                        type="text"
                                        value={guestName}
                                        onChange={(event) => setGuestName(event.target.value)}
                                        onKeyDown={(event) => {
                                            if (event.key === 'Enter') handleCheckoutConfirm(room.id);
                                            if (event.key === 'Escape') handleCheckoutCancel();
                                        }}
                                        placeholder={dict.guestNamePlaceholder}
                                        autoFocus
                                        aria-label={`${dict.guestNamePlaceholder} — ${room.id}`}
                                        className="w-full rounded-lg border border-fg/10 bg-black/30 px-2.5 py-1.5 text-[11px] font-medium text-fg placeholder:text-fg-subtle focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                                    />
                                    <div className="flex gap-1.5">
                                        <button type="button" onClick={() => handleCheckoutConfirm(room.id)} className={BLUE}>
                                            <i className="fa-solid fa-check text-[10px]" aria-hidden="true"></i> {dict.confirmCheckout}
                                        </button>
                                        <button
                                            type="button"
                                            onClick={handleCheckoutCancel}
                                            aria-label={dict.clearFilters}
                                            className={ICON_BUTTON}
                                        >
                                            <i className="fa-solid fa-xmark text-[11px]" aria-hidden="true"></i>
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                <div className="flex gap-1.5">
                                    {isDirty && (
                                        <button type="button" onClick={() => onChangeStatus(room.id, 'cleaning')} className={AMBER}>
                                            <i className="fa-solid fa-play text-[9px]" aria-hidden="true"></i> {dict.quickActionStart}
                                        </button>
                                    )}

                                    {isCleaning && (
                                        <button
                                            type="button"
                                            onClick={() => onOpenQc(room.id)}
                                            className={GREEN}
                                            title="Perform the 3-point QC inspection and mark clean"
                                        >
                                            <i className="fa-solid fa-clipboard-check text-[10px]" aria-hidden="true"></i> {dict.quickActionQc}
                                        </button>
                                    )}

                                    {room.status === 'occupied' && (
                                        <button type="button" onClick={() => setConfirmingCheckoutId(room.id)} className={BLUE}>
                                            <i className="fa-solid fa-right-from-bracket text-[10px]" aria-hidden="true"></i> {dict.quickActionCheckOut}
                                        </button>
                                    )}

                                    {!isDirty && !isCleaning && room.status !== 'occupied' && (
                                        <button type="button" onClick={() => onChangeStatus(room.id, 'dirty')} className={ROSE}>
                                            <i className="fa-solid fa-broom text-[10px]" aria-hidden="true"></i> {dict.quickActionMarkDirty}
                                        </button>
                                    )}

                                    <button
                                        type="button"
                                        onClick={() => onOpenEdit(room.id)}
                                        aria-label={`${dict.editRoom} ${room.id}`}
                                        title={dict.editRoom}
                                        className={ICON_BUTTON}
                                    >
                                        <i className="fa-solid fa-sliders text-[11px]" aria-hidden="true"></i>
                                    </button>
                                </div>
                            )}
                        </div>
                    </article>
                );
            })}
        </div>
    );
}
