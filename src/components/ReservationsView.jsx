import React, { useMemo, useState } from 'react';
import { groupReservations, isDirectSource, SOURCE_LABELS } from '../services/reservationService';
import AvailabilityGrid from './AvailabilityGrid';
import guestEntrance from '../assets/hotel-front-desk-parc.jpg';

const KPI = 'rounded-xl border border-fg/[0.07] bg-shell-850 px-4 py-3';
const ROW_ACTION = 'flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10.5px] font-bold transition active:scale-[0.98]';
const MANAGER_PHONE_KEY = 'sage_on_call_manager_phone';

function ManagerContact({ spanish, phone, onChange }) {
    const [draft, setDraft] = useState(phone);
    const [invalid, setInvalid] = useState(false);
    const [open, setOpen] = useState(false);

    return (
        <div className="rounded-xl border border-fg/[0.07] bg-shell-850 px-3.5 py-3">
            <button
                type="button"
                onClick={() => setOpen(o => !o)}
                className="flex w-full cursor-pointer items-center justify-between gap-2 text-left"
            >
                <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-fg-muted">
                    <i className="fa-solid fa-user-tie text-[11px] text-brand-400"></i>
                    {spanish ? 'Gerente de guardia' : 'On-call manager'}
                    {phone && (
                        <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-[9.5px] font-semibold normal-case tracking-normal text-emerald-300">
                            {phone}
                        </span>
                    )}
                </span>
                <i className={`fa-solid fa-chevron-${open ? 'up' : 'down'} text-[10px] text-fg-subtle`}></i>
            </button>

            {open && (
                <form
                    className="mt-3 flex flex-wrap items-end gap-2 border-t border-fg/[0.06] pt-3"
                    onSubmit={event => {
                        event.preventDefault();
                        const normalized = draft.trim().replace(/[\s().-]/g, '');
                        if (normalized && !/^\+[1-9]\d{6,14}$/.test(normalized)) {
                            setInvalid(true);
                            return;
                        }
                        setInvalid(false);
                        onChange(normalized);
                    }}
                >
                    <label className="grid gap-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-muted">
                        {spanish ? 'Teléfono (este navegador)' : 'Phone (this browser)'}
                        <input
                            type="tel" value={draft} onChange={event => setDraft(event.target.value)} placeholder="+1 555 123 4567"
                            className="w-48 rounded-md border border-fg/[0.1] bg-fg/[0.04] px-2.5 py-2 text-[12px] font-medium text-fg placeholder:text-fg-subtle outline-none transition focus:border-brand-500/50 focus:bg-fg/[0.06] focus:ring-2 focus:ring-brand-500/20"
                        />
                    </label>
                    <button className="flex cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-2 text-[11px] font-bold text-white transition hover:bg-brand-500 active:scale-[0.98]">
                        {spanish ? 'Guardar' : 'Save number'}
                    </button>
                    {invalid && <p role="alert" className="w-full text-[11px] font-medium text-rose-300">{spanish ? 'Incluye + y el código de país.' : 'Include + and the country code.'}</p>}
                </form>
            )}
        </div>
    );
}

function KeyHandoff({ reservation, room, spanish, managerPhone, onKeyRequest, onCheckIn }) {
    const [eta, setEta] = useState('');
    const message = room
        ? `3101 Sage Rd: A guest is waiting at the office door for a key to suite ${room.id}. Please follow up with the front desk.`
        : '3101 Sage Rd: A guest is waiting at the office door. Please follow up with the front desk.';
    return (
        <div className="mt-2.5 w-full space-y-2.5 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] p-3">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-amber-200">
                <i className="fa-solid fa-person-walking-arrow-right text-[10px]"></i>
                {spanish ? 'Llegó a las' : 'Arrived at'} {new Date(reservation.waitingForKeyAt).toLocaleTimeString(spanish ? 'es-US' : 'en-US', { hour: 'numeric', minute: '2-digit' })}
                {reservation.keyEtaMinutes !== null && reservation.keyEtaMinutes !== undefined &&
                    ` · ${spanish ? 'Confirmado' : 'Acknowledged'} · ${reservation.keyEtaMinutes} min ETA`}
            </p>

            <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
                event.preventDefault();
                if (eta !== '') onKeyRequest(reservation.id, Number(eta));
            }}>
                <label className="grid gap-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-amber-200/80">
                    {spanish ? 'Llegada estimada (min)' : 'Manager ETA (minutes)'}
                    <input type="number" min="0" max="1440" step="1" required value={eta}
                        onChange={event => setEta(event.target.value)}
                        className="w-24 rounded-md border border-fg/[0.1] bg-fg/[0.04] px-2.5 py-1.5 text-[12px] font-medium text-fg outline-none transition focus:border-amber-400/50 focus:ring-2 focus:ring-amber-400/20" />
                </label>
                <button className={`${ROW_ACTION} border border-amber-400/30 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25`}>
                    <i className="fa-solid fa-clock text-[10px]"></i>
                    {spanish ? 'Confirmar llegada' : 'Acknowledge and save ETA'}
                </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
                {managerPhone && (
                    <a href={`sms:${managerPhone}?&body=${encodeURIComponent(message)}`} className={`${ROW_ACTION} border border-fg/10 bg-fg/[0.04] text-fg-2 hover:bg-fg/[0.08]`}>
                        <i className="fa-solid fa-comment-sms text-[10px] text-sky-300"></i>
                        {spanish ? 'Abrir SMS al gerente' : 'Open text to manager'}
                    </a>
                )}
                <button type="button" disabled={room?.status !== 'clean'} onClick={() => onCheckIn(reservation)}
                    className={`${ROW_ACTION} bg-emerald-600 text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40`}>
                    <i className="fa-solid fa-key text-[10px]"></i>
                    {spanish ? 'Llave entregada' : 'Key handed over'}
                </button>
            </div>
            {room?.status !== 'clean' && (
                <p className="flex items-center gap-1.5 text-[10.5px] font-medium text-amber-200/70">
                    <i className="fa-solid fa-triangle-exclamation text-[9px]"></i>
                    {spanish ? 'Asigna una suite lista para completar el registro.' : 'Assign a ready suite to finish check-in.'}
                </p>
            )}
        </div>
    );
}

function fmtDate(dateStr, dict) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(dict.resLocale || 'en-US', { month: 'short', day: 'numeric' });
}

function SourceBadge({ source, channel, dict }) {
    const isDirect = isDirectSource(source);
    return (
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] ${
            isDirect ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300' : 'border-brand-400/40 bg-brand-500/15 text-brand-300'
        }`}>
            {SOURCE_LABELS[source] || source}
            {channel === 'voice' && (
                <i className="fa-solid fa-phone-volume text-[9px]" role="img" title={dict.resChannelVoice} aria-label={dict.resChannelVoice}></i>
            )}
            {channel === 'whatsapp' && (
                <i className="fa-brands fa-whatsapp text-[9px]" role="img" title={dict.resChannelWhatsapp} aria-label={dict.resChannelWhatsapp}></i>
            )}
        </span>
    );
}

function ReservationRow({ r, rooms, dict, onEdit, onCheckIn, onCheckOut, onCancel, onKeyRequest, managerPhone }) {
    const room = rooms.find(room => room.id === r.roomId);
    const waiting = r.status === 'upcoming' && Boolean(r.waitingForKeyAt);
    const spanish = dict.resLocale?.startsWith('es');
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-fg/[0.06] bg-shell-900 px-3.5 py-3">
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                    <span className="truncate text-[12.5px] font-bold text-fg">{r.guestName}</span>
                    <SourceBadge source={r.source} channel={r.channel} dict={dict} />
                </div>
                <p className="mt-0.5 text-[10.5px] font-medium text-fg-muted">
                    {room ? `${dict.suiteLabel} ${room.id} · ${room.type}` : dict.resUnassigned}
                    <span className="mx-1.5">&middot;</span>
                    {fmtDate(r.checkIn, dict)} – {fmtDate(r.checkOut, dict)}
                    {r.rate > 0 && <><span className="mx-1.5">&middot;</span>${r.rate}/night</>}
                </p>
            </div>
            <div className="flex flex-shrink-0 items-center gap-1.5">
                {r.status === 'upcoming' && !waiting && (
                    <>
                        <button type="button" onClick={() => onKeyRequest(r.id)} className={`${ROW_ACTION} bg-amber-400/20 text-amber-200`}>
                            {spanish ? 'Esperando llave' : 'Queue for key'}
                        </button>
                        <button type="button" onClick={() => onCheckIn(r)} className={`${ROW_ACTION} bg-emerald-600 text-white hover:bg-emerald-500`} disabled={!room}>
                            <i className="fa-solid fa-key text-[10px]"></i> {dict.resCheckInAction}
                        </button>
                    </>
                )}
                {r.status === 'checked-in' && (
                    <button type="button" onClick={() => onCheckOut(r)} className={`${ROW_ACTION} bg-blue-600 text-white hover:bg-blue-500`}>
                        <i className="fa-solid fa-right-from-bracket text-[10px]"></i> {dict.resCheckOutAction}
                    </button>
                )}
                <button type="button" onClick={() => onEdit(r)} className={`${ROW_ACTION} border border-fg/10 bg-fg/[0.04] text-fg-3 hover:text-fg`}>
                    <i className="fa-solid fa-pen text-[10px]"></i>
                </button>
                {r.status === 'upcoming' && (
                    <button type="button" onClick={() => onCancel(r)} className={`${ROW_ACTION} border border-rose-500/30 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20`}>
                        <i className="fa-solid fa-xmark text-[10px]"></i>
                    </button>
                )}
            </div>
            {waiting && <KeyHandoff reservation={r} room={room} spanish={spanish} managerPhone={managerPhone} onKeyRequest={onKeyRequest} onCheckIn={onCheckIn} />}
        </div>
    );
}

function Section({ title, icon, tone, reservations, rooms, dict, emptyText, ...actions }) {
    return (
        <div className="space-y-2">
            <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-fg-muted">
                <i className={`fa-solid ${icon} text-[11px] ${tone}`}></i>
                {title}
                <span className="rounded-full border border-fg/10 bg-fg/[0.05] px-1.5 py-0.5 text-[10px] font-semibold text-fg-3">{reservations.length}</span>
            </h3>
            {reservations.length === 0 ? (
                <p className="rounded-xl border border-dashed border-fg/10 px-3.5 py-3 text-[11px] font-medium text-fg-subtle">{emptyText}</p>
            ) : (
                <div className="space-y-2">
                    {reservations.map(r => <ReservationRow key={r.id} r={r} rooms={rooms} dict={dict} {...actions} />)}
                </div>
            )}
        </div>
    );
}

export default function ReservationsView({
    rooms,
    reservations,
    dict,
    onNew,
    onEdit,
    onCheckIn,
    onKeyRequest,
    onCheckOut,
    onCancel
}) {
    const [query, setQuery] = useState('');
    const [managerPhone, setManagerPhone] = useState(() => {
        try {
            const phone = localStorage.getItem(MANAGER_PHONE_KEY) || '';
            return /^\+[1-9]\d{6,14}$/.test(phone) ? phone : '';
        } catch {
            return '';
        }
    });
    const spanish = dict.resLocale?.startsWith('es');
    const saveManagerPhone = (phone) => {
        try {
            localStorage.setItem(MANAGER_PHONE_KEY, phone);
        } catch {
            // Keep the contact available for the current session.
        }
        setManagerPhone(phone);
    };

    const filtered = useMemo(() => {
        const q = query.trim().toLowerCase();
        if (!q) return reservations;
        return reservations.filter(r =>
            r.guestName.toLowerCase().includes(q) ||
            String(r.roomId || '').includes(q) ||
            r.source.includes(q)
        );
    }, [reservations, query]);

    const groups = useMemo(() => groupReservations(filtered), [filtered]);
    const directCount = reservations.filter(r => isDirectSource(r.source) && r.status !== 'cancelled').length;
    const oyoCount = reservations.filter(r => !isDirectSource(r.source) && r.status !== 'cancelled').length;

    const actions = { onEdit, onCheckIn, onCheckOut, onCancel, onKeyRequest, managerPhone };

    return (
        <section className="space-y-3.5" aria-label="Reservations">
            {/* The guest entrance off the garage — where arrivals actually walk in. */}
            <header className="theme-dark-scope relative flex min-h-[132px] flex-wrap items-end justify-between gap-3 overflow-hidden rounded-xl border border-fg/10 px-5 pb-4 pt-10 shadow-lg sm:px-6">
                <img
                    src={guestEntrance}
                    alt=""
                    aria-hidden="true"
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 h-full w-full object-cover object-[center_55%]"
                />
                <div className="hero-scrim absolute inset-0" aria-hidden="true"></div>
                <div className="relative">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-3">{dict.resEyebrow}</p>
                    <h2 className="mt-1 font-display text-[26px] leading-none text-fg">{dict.resHeading}</h2>
                    <p className="mt-1.5 max-w-xl text-[11.5px] font-medium text-fg-3">{dict.resDesc}</p>
                </div>
                <button
                    type="button"
                    onClick={onNew}
                    className="relative flex cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-[11.5px] font-bold text-white transition hover:bg-brand-500 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                    <i className="fa-solid fa-plus" aria-hidden="true"></i>
                    {dict.resNewTitle}
                </button>
            </header>

            <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{dict.resArrivingToday}</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-emerald-300">{groups.arrivingToday.length}</p>
                </div>
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{dict.resDepartingToday}</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-blue-300">{groups.departingToday.length}</p>
                </div>
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{dict.resInHouse}</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-fg">{groups.inHouse.length}</p>
                </div>
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{dict.resDirectVsOyo}</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums">
                        <span className="text-emerald-300">{directCount}</span>
                        <span className="mx-1 text-slate-600">/</span>
                        <span className="text-brand-300">{oyoCount}</span>
                    </p>
                </div>
            </div>

            <AvailabilityGrid rooms={rooms} reservations={reservations} />

            <div className="relative">
                <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-fg-subtle"></i>
                <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={dict.resSearchPlaceholder}
                    className="w-full max-w-sm rounded-lg border border-fg/[0.08] bg-shell-850 py-2 pl-8 pr-3 text-[12px] font-medium text-fg-2 placeholder:text-fg-subtle focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
            </div>

            <div className="space-y-5">
                <ManagerContact spanish={spanish} phone={managerPhone} onChange={saveManagerPhone} />
                <Section title={spanish ? 'Esperando llave' : 'Waiting for key'} icon="fa-key" tone="text-amber-400"
                    reservations={groups.waitingForKey} rooms={rooms} dict={dict}
                    emptyText={spanish ? 'Nadie está esperando una llave.' : 'No guests are waiting for a key.'} {...actions} />
                <Section title={dict.resArrivingToday} icon="fa-door-open" tone="text-emerald-400" reservations={groups.arrivingToday} rooms={rooms} dict={dict} emptyText={dict.resNoArrivals} {...actions} />
                <Section title={dict.resDepartingToday} icon="fa-right-from-bracket" tone="text-blue-400" reservations={groups.departingToday} rooms={rooms} dict={dict} emptyText={dict.resNoDepartures} {...actions} />
                <Section title={dict.resInHouse} icon="fa-bed" tone="text-fg-muted" reservations={groups.inHouse} rooms={rooms} dict={dict} emptyText={dict.resNoInHouse} {...actions} />
                <Section title={dict.resUpcoming} icon="fa-calendar-days" tone="text-amber-400" reservations={groups.upcoming} rooms={rooms} dict={dict} emptyText={dict.resNoUpcoming} {...actions} />
            </div>
        </section>
    );
}
