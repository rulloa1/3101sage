import React, { useMemo, useState } from 'react';
import { groupReservations } from '../services/reservationService';

const KPI = 'rounded-xl border border-white/[0.07] bg-shell-850 px-4 py-3';
const ROW_ACTION = 'flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10.5px] font-bold transition active:scale-[0.98]';
const MANAGER_PHONE_KEY = 'sage_on_call_manager_phone';

function ManagerContact({ spanish, phone, onChange }) {
    const [draft, setDraft] = useState(phone);
    const [invalid, setInvalid] = useState(false);
    return (
        <details className="rounded-lg border border-white/10 bg-shell-900 p-3 text-sm text-slate-200">
            <summary className="cursor-pointer">{spanish ? 'Gerente de guardia' : 'On-call manager'}</summary>
            <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={event => {
                event.preventDefault();
                const normalized = draft.trim().replace(/[\s().-]/g, '');
                if (normalized && !/^\+[1-9]\d{6,14}$/.test(normalized)) {
                    setInvalid(true);
                    return;
                }
                setInvalid(false);
                onChange(normalized);
            }}>
                <label className="grid gap-1">
                    {spanish ? 'Teléfono (este navegador)' : 'Phone (this browser)'}
                    <input type="tel" value={draft} onChange={event => setDraft(event.target.value)} placeholder="+1 555 123 4567"
                        className="rounded-md border border-white/20 bg-shell-850 px-2 py-2" />
                </label>
                <button className={`${ROW_ACTION} bg-shell-700 text-white`}>{spanish ? 'Guardar' : 'Save number'}</button>
                {invalid && <p role="alert" className="w-full text-rose-300">{spanish ? 'Incluye + y el código de país.' : 'Include + and the country code.'}</p>}
                {!invalid && phone && <p className="w-full text-slate-400">{spanish ? 'Guardado' : 'Saved'} · {phone}</p>}
            </form>
        </details>
    );
}

function KeyHandoff({ reservation, room, spanish, managerPhone, onKeyRequest, onCheckIn }) {
    const [eta, setEta] = useState('');
    const message = room
        ? `3101 Sage Rd: A guest is waiting at the office door for a key to suite ${room.id}. Please follow up with the front desk.`
        : '3101 Sage Rd: A guest is waiting at the office door. Please follow up with the front desk.';
    return (
        <div className="flex w-full flex-wrap items-end gap-2 border-t border-white/10 pt-2 text-xs text-slate-300">
            <p className="w-full">
                {spanish ? 'Llegó a las' : 'Arrived at'} {new Date(reservation.waitingForKeyAt).toLocaleTimeString(spanish ? 'es-US' : 'en-US', { hour: 'numeric', minute: '2-digit' })}
                {reservation.keyEtaMinutes !== null && reservation.keyEtaMinutes !== undefined &&
                    ` · ${spanish ? 'Confirmado' : 'Acknowledged'} · ${reservation.keyEtaMinutes} min ETA`}
            </p>
            <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
                event.preventDefault();
                if (eta !== '') onKeyRequest(reservation.id, Number(eta));
            }}>
                <label className="grid gap-1">
                    {spanish ? 'Llegada estimada (min)' : 'Manager ETA (minutes)'}
                    <input type="number" min="0" max="1440" step="1" required value={eta}
                        onChange={event => setEta(event.target.value)} className="w-24 rounded-md border border-white/20 bg-shell-850 px-2 py-1.5" />
                </label>
                <button className={`${ROW_ACTION} bg-shell-700 text-white`}>{spanish ? 'Confirmar llegada' : 'Acknowledge and save ETA'}</button>
            </form>
            {managerPhone && (
                <a href={`sms:${managerPhone}?&body=${encodeURIComponent(message)}`} className={`${ROW_ACTION} bg-shell-700 text-white`}>
                    {spanish ? 'Abrir SMS al gerente' : 'Open text to manager'}
                </a>
            )}
            <button type="button" disabled={room?.status !== 'clean'} onClick={() => onCheckIn(reservation)}
                className={`${ROW_ACTION} bg-emerald-600 text-white disabled:cursor-not-allowed disabled:opacity-50`}>
                {spanish ? 'Llave entregada' : 'Key handed over'}
            </button>
            {room?.status !== 'clean' && <p className="w-full">{spanish ? 'Asigna una suite lista para completar el registro.' : 'Assign a ready suite to finish check-in.'}</p>}
        </div>
    );
}

function fmtDate(dateStr, dict) {
    const [y, m, d] = dateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(dict.resLocale || 'en-US', { month: 'short', day: 'numeric' });
}

function SourceBadge({ source, dict }) {
    const isDirect = source === 'direct';
    return (
        <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9.5px] font-bold uppercase tracking-[0.08em] ${
            isDirect ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300' : 'border-brand-400/40 bg-brand-500/15 text-brand-300'
        }`}>
            {isDirect ? dict.resSourceDirect : 'OYO'}
        </span>
    );
}

function ReservationRow({ r, rooms, dict, onEdit, onCheckIn, onCheckOut, onCancel, onKeyRequest, managerPhone }) {
    const room = rooms.find(room => room.id === r.roomId);
    const waiting = r.status === 'upcoming' && Boolean(r.waitingForKeyAt);
    const spanish = dict.resLocale?.startsWith('es');
    return (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-shell-900 px-3.5 py-3">
            <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                    <span className="truncate text-[12.5px] font-bold text-white">{r.guestName}</span>
                    <SourceBadge source={r.source} dict={dict} />
                </div>
                <p className="mt-0.5 text-[10.5px] font-medium text-slate-400">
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
                <button type="button" onClick={() => onEdit(r)} className={`${ROW_ACTION} border border-white/10 bg-white/[0.04] text-slate-300 hover:text-white`}>
                    <i className="fa-solid fa-pen text-[10px]"></i>
                </button>
                {(r.status === 'upcoming' || r.status === 'checked-in') && (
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
            <h3 className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">
                <i className={`fa-solid ${icon} text-[11px] ${tone}`}></i>
                {title}
                <span className="rounded-full border border-white/10 bg-white/[0.05] px-1.5 py-0.5 text-[10px] font-semibold text-slate-300">{reservations.length}</span>
            </h3>
            {reservations.length === 0 ? (
                <p className="rounded-xl border border-dashed border-white/10 px-3.5 py-3 text-[11px] font-medium text-slate-500">{emptyText}</p>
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
    const directCount = reservations.filter(r => r.source === 'direct' && r.status !== 'cancelled').length;
    const oyoCount = reservations.filter(r => r.source === 'oyo' && r.status !== 'cancelled').length;

    const actions = { onEdit, onCheckIn, onCheckOut, onCancel, onKeyRequest, managerPhone };

    return (
        <section className="space-y-3.5" aria-label="Reservations">
            <header className="flex flex-wrap items-end justify-between gap-3">
                <div>
                    <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">{dict.resEyebrow}</p>
                    <h2 className="mt-1 font-display text-[24px] leading-none text-white">{dict.resHeading}</h2>
                    <p className="mt-1.5 max-w-xl text-[11.5px] font-medium text-slate-400">{dict.resDesc}</p>
                </div>
                <button
                    type="button"
                    onClick={onNew}
                    className="flex cursor-pointer items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-[11.5px] font-bold text-white transition hover:bg-brand-500 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                >
                    <i className="fa-solid fa-plus" aria-hidden="true"></i>
                    {dict.resNewTitle}
                </button>
            </header>

            <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-4">
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-500">{dict.resArrivingToday}</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-emerald-300">{groups.arrivingToday.length}</p>
                </div>
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-500">{dict.resDepartingToday}</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-blue-300">{groups.departingToday.length}</p>
                </div>
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-500">{dict.resInHouse}</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums text-white">{groups.inHouse.length}</p>
                </div>
                <div className={KPI}>
                    <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-slate-500">{dict.resDirectVsOyo}</p>
                    <p className="mt-1 font-display text-[22px] leading-none tabular-nums">
                        <span className="text-emerald-300">{directCount}</span>
                        <span className="mx-1 text-slate-600">/</span>
                        <span className="text-brand-300">{oyoCount}</span>
                    </p>
                </div>
            </div>

            <div className="relative">
                <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-slate-500"></i>
                <input
                    type="search"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder={dict.resSearchPlaceholder}
                    className="w-full max-w-sm rounded-lg border border-white/[0.08] bg-shell-850 py-2 pl-8 pr-3 text-[12px] font-medium text-slate-100 placeholder:text-slate-500 focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                />
            </div>

            <div className="space-y-5">
                <ManagerContact spanish={spanish} phone={managerPhone} onChange={saveManagerPhone} />
                <Section title={spanish ? 'Esperando llave' : 'Waiting for key'} icon="fa-key" tone="text-amber-400"
                    reservations={groups.waitingForKey} rooms={rooms} dict={dict}
                    emptyText={spanish ? 'Nadie está esperando una llave.' : 'No guests are waiting for a key.'} {...actions} />
                <Section title={dict.resArrivingToday} icon="fa-door-open" tone="text-emerald-400" reservations={groups.arrivingToday} rooms={rooms} dict={dict} emptyText={dict.resNoArrivals} {...actions} />
                <Section title={dict.resDepartingToday} icon="fa-right-from-bracket" tone="text-blue-400" reservations={groups.departingToday} rooms={rooms} dict={dict} emptyText={dict.resNoDepartures} {...actions} />
                <Section title={dict.resInHouse} icon="fa-bed" tone="text-slate-400" reservations={groups.inHouse} rooms={rooms} dict={dict} emptyText={dict.resNoInHouse} {...actions} />
                <Section title={dict.resUpcoming} icon="fa-calendar-days" tone="text-amber-400" reservations={groups.upcoming} rooms={rooms} dict={dict} emptyText={dict.resNoUpcoming} {...actions} />
            </div>
        </section>
    );
}
