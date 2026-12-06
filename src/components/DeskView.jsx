import React, { useEffect, useState } from 'react';
import { getStatusConfig } from '../constants/i18n';
import { findOpenReservationForRoom } from '../services/reservationService';
import streetExterior from '../assets/sage-entrance.jpg';
import streetCorner from '../assets/sage-entrance-corner.jpg';
import garageEntrance from '../assets/garage-drive-in.jpg';
import garageLobby from '../assets/garage-office-parc.jpg';
import nightExterior from '../assets/sage-entrance-night.jpg';
import { propertyOf } from '../constants/properties';

// Each card shows its own building: Sage Rd suites (1–32) get Sage Rd
// frontage shots, OYO garage rooms (101–510) get garage shots. Within a side
// the crops rotate by room number so neighbouring cards don't look alike.
// (front-desk-interior.jpg stays out of the cards: it shows a staff member.)
const SAGE_PHOTOS = [
    { src: streetExterior, position: 'center 40%' },   // OYO entrance, day
    { src: streetCorner, position: '92% 40%' },         // palms + stone wall
    { src: nightExterior, position: '30% 50%' },        // entrance at night
    { src: streetCorner, position: '8% 30%' },          // oak tree + balconies
    { src: nightExterior, position: '82% 55%' },        // string lights at night
];
const OYO_PHOTOS = [
    { src: garageEntrance, position: 'center 55%' },    // garage drive-in
    { src: garageLobby, position: '12% 58%' },          // PARC HOTEL doors
    { src: garageLobby, position: '88% 55%' },          // red lobby wall + door
    { src: garageEntrance, position: '95% 30%' },       // red-roof building + sky
];
const roomPhoto = (room) => {
    const set = propertyOf(room) === 'oyo' ? OYO_PHOTOS : SAGE_PHOTOS;
    return set[(Number(room.id) || 0) % set.length];
};

/** When the guest scanned their room card, in the desk's own clock. */
function signedInTime(at, lang) {
    const value = Number(at);
    if (!Number.isFinite(value) || value <= 0) return '';
    return new Date(value).toLocaleTimeString(lang === 'es' ? 'es-US' : 'en-US', { hour: 'numeric', minute: '2-digit' });
}

function getCleaningMinutes(startedAt, now) {
    if (!startedAt) return null;
    const elapsedMs = now - startedAt;
    return Math.max(1, Math.floor(elapsedMs / 60000));
}

const THEME = {
    clean: {
        pill: 'border-emerald-400/50 bg-emerald-500/10 text-emerald-300',
    },
    cleaning: {
        pill: 'border-amber-400/50 bg-amber-500/10 text-amber-300',
    },
    dirty: {
        pill: 'border-rose-400/50 bg-rose-500/10 text-rose-300',
    },
    occupied: {
        pill: 'border-blue-400/50 bg-blue-500/10 text-blue-300',
    },
    dnd: {
        pill: 'border-violet-400/50 bg-violet-500/10 text-violet-300',
    },
    maintenance: {
        pill: 'border-violet-400/50 bg-violet-500/10 text-violet-300',
    },
};

const ACTION_BASE =
    'flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg min-h-10 px-3 py-2 text-xs font-bold transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2';
const AMBER = `${ACTION_BASE} bg-amber-500 text-[#231500] hover:bg-amber-400 focus-visible:ring-amber-300`;
const BLUE = `${ACTION_BASE} bg-blue-600 text-white hover:bg-blue-500 focus-visible:ring-blue-300`;
const GREEN = `${ACTION_BASE} bg-emerald-700 text-white hover:bg-emerald-600 focus-visible:ring-emerald-300`;
const ROSE = `${ACTION_BASE} border border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20 focus-visible:ring-rose-400`;
const ICON_BUTTON =
    'flex cursor-pointer items-center justify-center min-h-10 min-w-10 rounded-lg border border-fg/10 bg-fg/[0.04] px-2.5 py-2 text-fg-muted transition hover:border-fg/25 hover:text-fg active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70';

export default function DeskView({
    rooms,
    layout = 'cards',
    currentLang,
    dict,
    onChangeStatus,
    onOpenQc,
    onOpenEdit,
    onCheckout,
    onQuickCheckIn,
    reservations = []
}) {
    const [confirmingCheckoutId, setConfirmingCheckoutId] = useState(null);
    const [guestName, setGuestName] = useState('');

    const [now, setNow] = useState(Date.now);
    const [sortByCleaningTime, setSortByCleaningTime] = useState(false);
    const hasCleaningRooms = rooms.some(room => room.status === 'cleaning');

    useEffect(() => {
        if (!hasCleaningRooms) return;
        setNow(Date.now());
        const timer = setInterval(() => setNow(Date.now()), 60000);
        return () => clearInterval(timer);
    }, [hasCleaningRooms]);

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

    const cleaningStart = room => room.status === 'cleaning' && room.cleaningStartedAt
        ? room.cleaningStartedAt : Infinity;
    const orderedRooms = sortByCleaningTime && hasCleaningRooms
        ? [...rooms].sort((first, second) => cleaningStart(first) - cleaningStart(second))
        : rooms;
    const entries = orderedRooms.map((room) => {
        const cfg = getStatusConfig(room.status, currentLang);
        // Shown once the guest has scanned their room card.
        const signedIn = room.signedInAt ? (
            <p className="inline-flex items-center gap-1.5 self-start rounded-md border border-emerald-400/35 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-emerald-300">
                <i className="fa-solid fa-door-open text-[9px]" aria-hidden="true"></i>
                {dict.signedIn} {signedInTime(room.signedInAt, currentLang)}
            </p>
        ) : null;
        const theme = THEME[room.status] || THEME.maintenance;
        const cleaningMins = room.status === 'cleaning' ? getCleaningMinutes(room.cleaningStartedAt, now) : null;
        const isDirty = room.status === 'dirty';
        const isCleaning = room.status === 'cleaning';
        const isConfirming = confirmingCheckoutId === room.id && room.status === 'occupied';

        const actions = (
            isConfirming ? (
                        <div className="space-y-1.5">
                            <p className="text-xs font-bold text-fg">{dict.confirmCheckout} · {dict.suiteLabel} {room.id}</p>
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
                                    aria-label={currentLang === 'es' ? 'Cancelar salida' : 'Cancel checkout'}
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
                                <button type="button" onClick={() => {
                                    setGuestName(findOpenReservationForRoom(reservations, room.id)?.guestName || '');
                                    setConfirmingCheckoutId(room.id);
                                }} className={BLUE}>
                                    <i className="fa-solid fa-right-from-bracket text-[10px]" aria-hidden="true"></i> {dict.quickActionCheckOut}
                                </button>
                            )}

                            {room.status === 'clean' && onQuickCheckIn && (
                                <button type="button" onClick={() => onQuickCheckIn(room.id)} className={GREEN}>
                                    <i className="fa-solid fa-key text-[10px]" aria-hidden="true"></i> {dict.quickActionCheckIn}
                                </button>
                            )}

                            {room.status === 'clean' && (onQuickCheckIn ? (
                                <button
                                    type="button"
                                    onClick={() => onChangeStatus(room.id, 'dirty')}
                                    aria-label={`${dict.quickActionMarkDirty} ${room.id}`}
                                    title={dict.quickActionMarkDirty}
                                    className={`${ICON_BUTTON} hover:border-rose-400/50 hover:text-rose-300`}
                                >
                                    <i className="fa-solid fa-broom text-[11px]" aria-hidden="true"></i>
                                </button>
                            ) : (
                                <button type="button" onClick={() => onChangeStatus(room.id, 'dirty')} className={ROSE}>
                                    <i className="fa-solid fa-broom text-[10px]" aria-hidden="true"></i> {dict.quickActionMarkDirty}
                                </button>
                            ))}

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
                    )
        );

        if (layout === 'table') {
            return (
                <tr key={room.id} role="row" className="desk-room-row align-middle hover:bg-fg/[0.035]">
                    <th scope="row" role="rowheader" className="desk-room-number px-4 py-3 text-left">
                        <span className="block text-base font-extrabold tabular-nums text-fg">{room.id}</span>
                        <span className="block text-xs font-normal text-fg-muted">{room.type}</span>
                    </th>
                    <td role="cell" className="desk-room-location px-4 py-3 text-xs text-fg-muted">
                        {dict.floorLabel} {room.floor}
                        {room.wing && <span className="block">{room.wing}</span>}
                    </td>
                    <td role="cell" className="desk-room-status px-4 py-3">
                        <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-semibold ${theme.pill}`}>
                            <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true"></span>
                            {cfg.label}
                        </span>
                        {cleaningMins && <span className="ml-2 text-xs text-fg-muted">{cleaningMins} min</span>}
                        {signedIn && <div className="mt-1.5">{signedIn}</div>}
                    </td>
                    <td role="cell" className="desk-room-notes max-w-xs break-words px-4 py-3 text-xs leading-relaxed text-fg-muted">
                        {room.notes || <span aria-label={dict.noNotes}>—</span>}
                    </td>
                    <td role="cell" className="desk-room-actions w-56 px-4 py-3">{actions}</td>
                </tr>
            );
        }

        return (
            <article
                key={room.id}
                className="room-card flex min-w-0 flex-col overflow-hidden rounded-xl border border-fg/10 bg-shell-850"
            >
                {/* Photo of the suite's building section, so the card says where it is at a glance. */}
                <div className="relative h-[92px] shrink-0 overflow-hidden">
                    <img
                        src={roomPhoto(room).src}
                        alt=""
                        aria-hidden="true"
                        loading="lazy"
                        decoding="async"
                        style={{ objectPosition: roomPhoto(room).position }}
                        className="absolute inset-0 h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/10" aria-hidden="true"></div>
                    <div className="relative flex h-full flex-col justify-between p-3">
                        {/* Solid card-coloured backing so the pill reads on bright walls and
                            sky, and its status colour follows the active theme. */}
                        <span className="self-end rounded-full bg-shell-850 shadow-sm">
                            <span className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-1 text-xs font-bold ${theme.pill}`}>
                                <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden="true"></span>
                                {cfg.label}{cleaningMins && <span className="tabular-nums">({cleaningMins} min)</span>}
                            </span>
                        </span>
                        <h3 className="text-2xl font-extrabold leading-none tracking-tight tabular-nums text-white">
                            <span className="mr-1.5 text-xs font-semibold text-white/75">{dict.suiteLabel}</span>
                            {room.id}
                        </h3>
                    </div>
                </div>
                <div className="flex-1 space-y-2 px-4 pb-4 pt-3">
                    <p className="break-words text-sm font-semibold text-fg">{room.type}</p>
                    <p className="break-words text-xs font-medium text-fg-muted">
                        {dict.floorLabel} {room.floor}{room.wing && <> <span aria-hidden="true">/</span> {room.wing}</>}
                    </p>
                    {signedIn}
                    {room.notes && (
                        <p className="break-words rounded-md border-l-2 border-amber-500 bg-amber-500/10 px-2.5 py-2 text-xs leading-relaxed text-fg-3">
                            {room.notes}
                        </p>
                    )}
                </div>
                <div className="border-t border-fg/10 bg-fg/[0.02] px-4 py-3">{actions}</div>
            </article>
        );
    });

    const cleaningSort = hasCleaningRooms && (
        <button type="button" aria-pressed={sortByCleaningTime}
            onClick={() => setSortByCleaningTime(value => !value)}
            className="mb-3 min-h-10 rounded-lg border border-fg/15 px-3 text-xs font-bold text-fg hover:bg-fg/[0.06] aria-pressed:bg-fg/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
            {currentLang === 'es' ? 'Limpiezas más largas primero' : 'Longest cleaning first'}
        </button>
    );

    if (layout === 'table') {
        const columns = currentLang === 'es'
            ? [dict.suiteLabel, dict.floorLabel, 'Estado', 'Notas', 'Acciones']
            : [dict.suiteLabel, dict.floorLabel, 'Status', 'Notes', 'Actions'];

        return (
            <>
                {cleaningSort}
                <div className="desk-table-frame rounded-xl border border-fg/10 bg-shell-850 focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500" tabIndex={0} role="region" aria-label={dict.allSuites}>
                    <table role="table" className="desk-room-table w-full border-separate border-spacing-0">
                        <thead role="rowgroup" className="desk-room-head bg-shell-800 text-left text-xs text-fg-muted">
                            <tr role="row">{columns.map(label => <th key={label} role="columnheader" scope="col" className="px-4 py-3">{label}</th>)}</tr>
                        </thead>
                        <tbody role="rowgroup">{entries}</tbody>
                    </table>
                </div>
            </>
        );
    }

    return (
        <>
            {cleaningSort}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-3">{entries}</div>
        </>
    );
}
