import React, { useEffect, useMemo, useRef, useState } from 'react';
import { findOpenReservationForRoom } from '../services/reservationService';
import { folioTotals, getFolio } from '../services/folioService';
import { formatElapsed } from '../services/checkoutService';
import { propertyOf } from '../constants/properties';
import exteriorPhoto from '../assets/sage-entrance.jpg';

// FRONT DESK CONSOLE
//
// The desk as it is worked on a shift: one header with the day's live state and
// the actions that start most shifts, the property strip, check-in readiness
// beside today's activity, then the turnover board grouped by housekeeping
// state — Clean / Ready, In Progress, Dirty / Vacant, Occupied, Maint / DND.
// Every card is wired to the app's own actions (status change, QC, check-in,
// checkout, move, suite details); nothing here is a static mock-up.

const GROUPS = [
    { key: 'clean', label: 'Clean / Ready', dot: 'bg-emerald-500', chip: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700' },
    { key: 'cleaning', label: 'In Progress', dot: 'bg-amber-500', chip: 'border-amber-500/40 bg-amber-500/10 text-amber-700' },
    { key: 'dirty', label: 'Dirty / Vacant', dot: 'bg-rose-500', chip: 'border-rose-500/40 bg-rose-500/10 text-rose-700' },
    { key: 'occupied', label: 'Occupied', dot: 'bg-sky-500', chip: 'border-sky-500/40 bg-sky-500/10 text-sky-700' },
    { key: 'maint', label: 'Maint / DND', dot: 'bg-violet-500', chip: 'border-violet-500/40 bg-violet-500/10 text-violet-700' }
];

const GROUP_OF = { clean: 'clean', cleaning: 'cleaning', dirty: 'dirty', occupied: 'occupied', maintenance: 'maint', dnd: 'maint' };

const ACTION = 'inline-flex min-h-9 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60';
const ACTION_PRIMARY = `${ACTION} bg-brand-600 text-white hover:bg-brand-500`;
const ACTION_DARK = `${ACTION} bg-fg/[0.08] text-fg hover:bg-fg/[0.14]`;
const ACTION_AMBER = `${ACTION} bg-amber-500 text-[#231500] hover:bg-amber-400`;
const ACTION_GREEN = `${ACTION} bg-emerald-700 text-white hover:bg-emerald-600`;
const ACTION_OUTLINE = `${ACTION} border border-fg/15 text-fg hover:bg-fg/[0.06]`;
const TOOL = 'inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-fg/[0.1] bg-fg/[0.03] px-2.5 py-1.5 text-[11.5px] font-semibold text-fg-2 transition hover:border-fg/20 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60';

/** Wing sections in the order the desk works them (1–8, 9–16, 17–32, then garage floors). */
function wingRank(wing) {
    const match = String(wing).match(/(\d+)/);
    return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER;
}

function cleaningMinutes(room, now) {
    if (room.status !== 'cleaning' || !room.cleaningStartedAt) return null;
    return Math.max(1, Math.floor((now - room.cleaningStartedAt) / 60000));
}

function shiftOf(date) {
    // Houston hours: the desk runs a day and an evening shift.
    const hour = Number(new Intl.DateTimeFormat('en-US', { hour: 'numeric', hour12: false, timeZone: 'America/Chicago' }).format(date));
    return hour >= 15 ? { chip: 'PM SHIFT', label: 'Evening' } : { chip: 'AM SHIFT', label: 'Day' };
}

function StatusChangeButton({ room, onOpenEdit }) {
    return (
        <button
            type="button"
            onClick={() => onOpenEdit(room.id)}
            aria-label={`Change status for Suite ${room.id}`}
            title="Change status, notes and suite details"
            className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-fg/10 text-fg-muted transition hover:border-fg/25 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60"
        >
            <i className="fa-solid fa-arrows-rotate text-[11px]" aria-hidden="true"></i>
        </button>
    );
}

function SuiteCard({
    room, now, showInternal, guestName, balance, onOpenEdit, onOpenQc, onChangeStatus, onCheckout, onCheckInRoom, onMoveGuest
}) {
    const minutes = cleaningMinutes(room, now);
    const group = GROUP_OF[room.status] || 'dirty';

    let detail = null;
    if (group === 'occupied') {
        detail = (
            <p className="flex items-center gap-1.5 text-[12px] font-semibold text-fg">
                <i className="fa-solid fa-user text-[10px] text-fg-subtle" aria-hidden="true"></i>
                <span className="truncate">{guestName}</span>
            </p>
        );
    } else if (group === 'cleaning') {
        detail = <p className="font-mono text-[11.5px] font-semibold text-amber-700">{minutes} min elapsed</p>;
    } else if (showInternal && room.notes) {
        detail = <p className="rounded-md bg-fg/[0.05] px-2 py-1 text-[11.5px] font-medium leading-snug text-fg-3">{room.notes}</p>;
    }

    return (
        <article className="flex min-w-0 flex-col rounded-xl border border-fg/10 bg-shell-850">
            <div className="flex items-start justify-between gap-2 px-3.5 pt-3">
                <h3 className="min-w-0 text-[15px] font-extrabold tracking-tight text-fg">
                    <span className="mr-1 text-[10px] font-bold uppercase tracking-[0.12em] text-fg-subtle">Suite</span>
                    <span className="font-mono tabular-nums">{room.id}</span>
                </h3>
                <StatusChangeButton room={room} onOpenEdit={onOpenEdit} />
            </div>

            <p className="px-3.5 text-[11.5px] font-medium text-fg-muted">
                {room.type}
                {room.wing && <> <span aria-hidden="true">·</span> {room.wing}</>}
            </p>

            <div className="space-y-1.5 px-3.5 py-2.5">
                {detail}
                {showInternal && (
                    <dl className="grid grid-cols-2 gap-x-2 gap-y-0.5 rounded-md border border-fg/10 bg-fg/[0.03] px-2 py-1.5 font-mono text-[10px] leading-tight text-fg-2">
                        <div className="flex justify-between gap-1">
                            <dt className="text-fg-subtle">Folio</dt>
                            <dd className={balance > 0 ? 'font-bold text-rose-700' : ''}>{balance > 0 ? `$${balance.toFixed(2)}` : 'clear'}</dd>
                        </div>
                        <div className="flex justify-between gap-1">
                            <dt className="text-fg-subtle">QR</dt>
                            <dd>{room.signedInAt ? new Date(room.signedInAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '—'}</dd>
                        </div>
                        <div className="flex justify-between gap-1">
                            <dt className="text-fg-subtle">Timer</dt>
                            <dd>{room.cleaningStartedAt ? new Date(room.cleaningStartedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '—'}</dd>
                        </div>
                        <div className="flex justify-between gap-1">
                            <dt className="text-fg-subtle">Updated</dt>
                            <dd>{room.updatedAt ? new Date(room.updatedAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) : '—'}</dd>
                        </div>
                    </dl>
                )}
            </div>

            <div className="mt-auto flex gap-1.5 border-t border-fg/[0.07] px-3.5 py-2.5">
                {group === 'clean' && (
                    <>
                        <button type="button" onClick={() => onCheckInRoom(room.id)} className={ACTION_PRIMARY}>Check In</button>
                        <button type="button" onClick={() => onOpenEdit(room.id)} className={ACTION_OUTLINE}>Full ID →</button>
                    </>
                )}
                {group === 'cleaning' && (
                    <button type="button" onClick={() => onOpenQc(room.id)} title="Run the 3-point QC inspection and mark clean" className={ACTION_GREEN}>
                        <i className="fa-solid fa-clipboard-check text-[10px]" aria-hidden="true"></i> QC &amp; Clean
                    </button>
                )}
                {group === 'dirty' && (
                    <>
                        <button type="button" onClick={() => onChangeStatus(room.id, 'cleaning')} className={ACTION_AMBER}>
                            <i className="fa-solid fa-play text-[9px]" aria-hidden="true"></i> Start Clean
                        </button>
                        <button type="button" onClick={() => onCheckInRoom(room.id)} className={ACTION_DARK}>Check In</button>
                    </>
                )}
                {group === 'occupied' && (
                    <>
                        <button type="button" onClick={() => onCheckout(room.id, guestName === 'No guest name' ? '' : guestName)} className={ACTION_DARK}>
                            <i className="fa-solid fa-right-from-bracket text-[10px]" aria-hidden="true"></i> Check Out
                        </button>
                        <button type="button" onClick={() => onMoveGuest(room.id)} className={ACTION_OUTLINE}>Move</button>
                    </>
                )}
                {group === 'maint' && (
                    <button type="button" onClick={() => onChangeStatus(room.id, 'dirty')} className={ACTION_OUTLINE}>
                        <i className="fa-solid fa-broom text-[10px]" aria-hidden="true"></i> Mark Dirty
                    </button>
                )}
            </div>
        </article>
    );
}

export default function FrontDeskConsole({
    rooms = [],
    property = 'ALL',
    propertyCounts = { sage: 0, oyo: 0 },
    onPropertyChange,
    demo = false,
    cloudStatus = { connected: false, label: 'Connecting…' },
    reservations = [],
    ledger = null,
    checkoutLog = [],
    signedIn = 0,
    onOpenRoomList,
    onOpenAddRoom,
    onOpenCheckIn,
    onCheckInRoom,
    onMoveGuest,
    onOpenEdit,
    onOpenQc,
    onChangeStatus,
    onCheckout,
    onOpenPropertyMap,
    openGuestRequests = [],
    onResolveGuestRequest
}) {
    const [search, setSearch] = useState('');
    const [wing, setWing] = useState('ALL');
    const [walkInOnly, setWalkInOnly] = useState(false);
    const [oyoView, setOyoView] = useState(false);
    const [now, setNow] = useState(Date.now);

    const hasCleaning = rooms.some(room => room.status === 'cleaning');
    useEffect(() => {
        if (!hasCleaning) return undefined;
        setNow(Date.now());
        const timer = setInterval(() => setNow(Date.now()), 60000);
        return () => clearInterval(timer);
    }, [hasCleaning]);

    // A property switch changes the universe, so the wing filter reopens.
    useEffect(() => { setWing('ALL'); }, [property]);

    // INTERNAL VIEW / OYO VIEW
    // Internal View is the full operations board. Pressing it switches to the
    // OYO side of the site — the garage rooms (101–510) are the OYO rooms
    // (see constants/properties.js); the Sage Rd suites 1–32 are the separate
    // entity 3101 manages — with Sage suites, folio money, QR sign-ins,
    // cleaners' timers and housekeeping notes hidden.
    const propertyBeforeOyoView = useRef(null);
    const toggleView = () => {
        const next = !oyoView;
        setOyoView(next);
        if (next) {
            if (property === 'sage') {
                propertyBeforeOyoView.current = 'sage';
                onPropertyChange?.('oyo');
            }
        } else if (propertyBeforeOyoView.current) {
            onPropertyChange?.(propertyBeforeOyoView.current);
            propertyBeforeOyoView.current = null;
        }
    };

    const viewRooms = useMemo(
        () => (oyoView ? rooms.filter(room => propertyOf(room) === 'oyo') : rooms),
        [rooms, oyoView]
    );

    const stats = useMemo(() => {
        const base = { clean: 0, cleaning: 0, dirty: 0, occupied: 0, dnd: 0, maintenance: 0 };
        viewRooms.forEach(room => { if (base[room.status] !== undefined) base[room.status] += 1; });
        const total = viewRooms.length;
        const maint = base.dnd + base.maintenance;
        return {
            ...base,
            total,
            maint,
            notes: viewRooms.filter(room => room.notes).length,
            ready: base.clean,
            needTurnover: base.dirty + base.cleaning,
            occupancy: total ? Math.round((base.occupied / total) * 100) : 0,
            readyPct: total ? Math.round((base.clean / total) * 100) : 0
        };
    }, [viewRooms]);

    const dueTotals = useMemo(() => {
        let total = 0;
        let count = 0;
        viewRooms.forEach(room => {
            const { balance } = folioTotals(getFolio(ledger, room.id));
            if (balance > 0) { total += balance; count += 1; }
        });
        return { total, count };
    }, [viewRooms, ledger]);

    const wings = useMemo(() => {
        const seen = new Map();
        viewRooms.forEach(room => {
            if (!room.wing) return;
            seen.set(room.wing, (seen.get(room.wing) || 0) + 1);
        });
        return [...seen.entries()]
            .sort((a, b) => wingRank(a[0]) - wingRank(b[0]))
            .map(([label, count]) => ({ label, count }));
    }, [viewRooms]);

    // The suite carries its own guest while it is occupied (set at check-in,
    // in the room editor or by an import), so the board can name the guest
    // without a reservation or a folio.
    const NO_GUEST_NAME = 'No guest name';
    const guestFor = (room) => {
        const reservation = findOpenReservationForRoom(reservations, room.id);
        if (reservation?.guestName) return reservation.guestName;
        if (room.guestName) return room.guestName;
        const fromFolio = getFolio(ledger, room.id).guest;
        return fromFolio || NO_GUEST_NAME;
    };

    const visible = useMemo(() => {
        const query = search.trim().toLowerCase();
        return viewRooms.filter(room => {
            if (wing !== 'ALL' && room.wing !== wing) return false;
            if (walkInOnly && room.status !== 'clean') return false;
            if (!query) return true;
            return String(room.id).includes(query)
                || room.type.toLowerCase().includes(query)
                || (room.wing || '').toLowerCase().includes(query)
                || (room.notes || '').toLowerCase().includes(query)
                || guestFor(room).toLowerCase().includes(query);
        });
        // guestFor reads reservations/ledger, both of which are in the dependency list.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [viewRooms, wing, walkInOnly, search, reservations, ledger]);

    const groups = useMemo(() => GROUPS.map(group => ({
        ...group,
        list: visible.filter(room => GROUP_OF[room.status] === group.key).sort((a, b) => a.id - b.id)
    })), [visible]);

    const today = new Date().toDateString();
    const checkOutsToday = checkoutLog.filter(entry => new Date(entry.timestamp).toDateString() === today);
    const turnedToday = checkOutsToday.filter(entry => rooms.some(room => room.id === entry.roomId && room.status === 'clean')).length;
    const checkInsToday = reservations.filter(r => r.checkedInAt && new Date(r.checkedInAt).toDateString() === today).length;
    const shift = shiftOf(new Date());
    const firstOccupied = rooms.filter(room => room.status === 'occupied').sort((a, b) => a.id - b.id)[0];

    // Every headline figure names the rooms it covers.
    const scopeName = oyoView
        ? 'OYO garage'
        : property === 'sage' ? 'Sage Rd suites'
        : property === 'oyo' ? 'OYO garage'
        : 'all suites';

    const propertyOptions = [
        { id: 'ALL', label: 'Both properties', count: (propertyCounts.sage || 0) + (propertyCounts.oyo || 0) },
        { id: 'sage', label: 'Sage Rd suites', count: propertyCounts.sage || 0 },
        { id: 'oyo', label: 'OYO garage', count: propertyCounts.oyo || 0 }
    ].filter(option => option.id === 'ALL' || option.count > 0);

    return (
        <div className="space-y-3.5">
            {/* ── HEADER ─────────────────────────────────────────────────── */}
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                    <h1 className="text-[26px] font-extrabold leading-none tracking-tight text-fg">Front desk</h1>
                    <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] font-medium text-fg-muted">
                        <span className="inline-flex items-center gap-1.5 font-bold text-emerald-600">
                            <span className={`h-1.5 w-1.5 rounded-full ${cloudStatus.connected ? 'bg-emerald-500 pulse-live' : 'bg-amber-500'}`} aria-hidden="true"></span>
                            {cloudStatus.connected ? 'Live sync' : (cloudStatus.needsKey ? 'Local mode' : cloudStatus.label)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold tabular-nums text-fg-2">{stats.total} suites</span>
                        <span aria-hidden="true">·</span>
                        <span>{oyoView ? 'Garage · OYO View' : (property === 'ALL' ? 'Sage Rd + Garage' : scopeName)}</span>
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                    <div className="relative">
                        <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-[10px] text-fg-subtle" aria-hidden="true"></i>
                        <input
                            type="search"
                            value={search}
                            onChange={event => setSearch(event.target.value)}
                            placeholder="Search suites"
                            aria-label="Search suites"
                            className="min-h-9 w-40 rounded-lg border border-fg/[0.1] bg-fg/[0.03] py-1.5 pl-7 pr-2.5 text-[11.5px] font-medium text-fg placeholder:text-fg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60"
                        />
                    </div>
                    <button
                        type="button"
                        onClick={toggleView}
                        aria-pressed={oyoView}
                        title="Toggle between the internal ops board and the OYO garage view"
                        className={oyoView
                            ? `${TOOL} border-violet-600 bg-violet-600 text-white hover:border-violet-500 hover:bg-violet-500 hover:text-white`
                            : `${TOOL} border-fg/25 bg-fg/[0.1] font-bold text-fg`}
                    >
                        <i className={`fa-solid ${oyoView ? 'fa-eye-slash' : 'fa-eye'} text-[10px]`} aria-hidden="true"></i>
                        {oyoView ? 'OYO View' : 'Internal View'}
                    </button>
                    <button type="button" onClick={onOpenRoomList} className={TOOL}>
                        <i className="fa-solid fa-file-import text-[10px]" aria-hidden="true"></i> Load room list
                    </button>
                    <button
                        type="button"
                        onClick={() => firstOccupied && onMoveGuest(firstOccupied.id)}
                        className={TOOL}
                        title={firstOccupied ? `Move a guest from Suite ${firstOccupied.id}` : 'No occupied suite to move'}
                    >
                        <i className="fa-solid fa-right-left text-[10px]" aria-hidden="true"></i> Move Guest
                    </button>
                    <button type="button" onClick={onOpenAddRoom} className={TOOL}>
                        <i className="fa-solid fa-plus text-[10px]" aria-hidden="true"></i> Add Suite
                    </button>
                    <button type="button" onClick={onOpenCheckIn} className={`${ACTION_PRIMARY} flex-none px-3 py-2`}>
                        <i className="fa-solid fa-id-card text-[11px]" aria-hidden="true"></i> Quick Check-In
                    </button>
                </div>
            </div>

            {/* Which board is on: the strip, the summary, the tinted board and
                the suite count all change, so the active view is unmistakable. */}
            <div
                role="status"
                aria-live="polite"
                className={`flex flex-wrap items-center gap-3 rounded-xl border px-3.5 py-2.5 ${oyoView
                    ? 'border-violet-500/50 bg-violet-500/[0.12] text-violet-900'
                    : 'border-fg/20 bg-fg/[0.06] text-fg'}`}
            >
                <span className="inline-flex items-center gap-1.5">
                    <i className={`fa-solid ${oyoView ? 'fa-eye-slash' : 'fa-eye'} text-[11px]`} aria-hidden="true"></i>
                    <strong className="text-[10.5px] font-extrabold uppercase tracking-[0.1em]">{oyoView ? 'OYO View active' : 'Internal ops view'}</strong>
                </span>
                <p className="min-w-0 flex-1 text-[11px] font-medium leading-relaxed">
                    {oyoView
                        ? `Showing the ${stats.total} OYO garage rooms only — Sage Rd suites, folio balances, QR sign-ins, cleaning timers and housekeeping notes are hidden.`
                        : `All ${stats.total} suites — Sage Rd 1–32 and garage 101–510 — with folio balances, QR sign-ins, cleaning timers and housekeeping notes.`}
                </p>
                <button
                    type="button"
                    onClick={toggleView}
                    className={`shrink-0 cursor-pointer rounded-md border px-2.5 py-1.5 text-[10.5px] font-bold transition ${oyoView
                        ? 'border-violet-600/50 bg-violet-500/15 text-violet-900 hover:bg-violet-500/25'
                        : 'border-fg/25 bg-fg/[0.08] text-fg hover:bg-fg/[0.14]'}`}
                >
                    {oyoView ? 'Switch to Internal View' : 'Switch to OYO View'}
                </button>
            </div>

            {!oyoView && (
                <section aria-label="Internal operations summary" className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                        dueTotals.count > 0
                            ? { label: 'Open balances', value: `$${dueTotals.total.toFixed(2)}`, note: `${dueTotals.count} suite${dueTotals.count === 1 ? '' : 's'} with dues` }
                            : { label: 'Open balances', value: '—', note: 'No open folios yet' },
                        dueTotals.count > 0
                            ? { label: 'Suites with dues', value: dueTotals.count, note: 'Folio balances' }
                            : { label: 'Suites with dues', value: '—', note: 'No open folios yet' },
                        signedIn > 0
                            ? { label: 'QR sign-ins today', value: signedIn, note: 'Guest QR check-ins' }
                            : { label: 'QR sign-ins today', value: '—', note: 'No QR sign-ins yet' },
                        { label: 'Suites with notes', value: stats.notes, note: stats.notes > 0 ? 'Housekeeping notes' : 'No notes on any suite' }
                    ].map(item => (
                        <div key={item.label} className="rounded-lg border border-fg/10 bg-fg/[0.03] px-3 py-2">
                            <p className="font-mono text-[9.5px] uppercase tracking-[0.1em] text-fg-subtle">{item.label}</p>
                            <p className="mt-0.5 font-mono text-[15px] font-bold tabular-nums text-fg">{item.value}</p>
                            <p className="mt-0.5 text-[9.5px] font-medium leading-tight text-fg-muted">{item.note}</p>
                        </div>
                    ))}
                </section>
            )}

            {demo && (
                <section aria-label="Sample data" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/35 bg-amber-500/[0.09] px-3.5 py-2.5">
                    <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9.5px] font-extrabold uppercase tracking-[0.12em] text-amber-700">Sample data</span>
                    <p className="min-w-0 flex-1 text-[11px] font-medium leading-relaxed text-fg-3">
                        This is an example board: the 32 Sage Rd suites and 50 garage rooms with demo statuses, timers and notes — not the owner's room list. Load the verified list to work real suites.
                    </p>
                    <button type="button" onClick={onOpenRoomList} className="cursor-pointer rounded-md border border-amber-600/40 bg-amber-500/15 px-2.5 py-1.5 text-[10.5px] font-bold text-amber-800 transition hover:bg-amber-500/25">
                        Load room list
                    </button>
                </section>
            )}

            {/* ── PROPERTY STRIP ────────────────────────────────────────── */}
            <section aria-label="OYO Hotel & Apartments Houston Galleria overview" className="theme-dark-scope relative overflow-hidden rounded-xl border border-fg/10">
                <img src={exteriorPhoto} alt="" aria-hidden="true" decoding="async" className="absolute inset-0 h-full w-full object-cover object-[center_45%]" />
                <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(8,12,15,0.95)_0%,rgba(8,12,15,0.82)_45%,rgba(8,12,15,0.40)_100%)]" aria-hidden="true"></div>
                <div className="relative flex flex-wrap items-end justify-between gap-4 px-4 py-4 sm:px-5">
                    <div className="min-w-0">
                        <p className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-white/70">OYO #90631 · 3101 Sage Rd · Houston Galleria, TX 77056</p>
                        <h2 className="mt-1 text-[22px] font-extrabold leading-tight tracking-tight text-white">OYO Hotel &amp; Apartments Houston Galleria</h2>
                        <p className="mt-1 text-[12px] font-medium text-white/85">
                            {shift.label} shift operations · <b className="font-bold text-white">{stats.ready}</b> suites clean &amp; sellable · <b className="font-bold text-white">{stats.occupied}</b> occupied · <b className="font-bold text-white">{stats.needTurnover}</b> in turnover
                        </p>
                    </div>
                    <div className="flex flex-col items-end gap-2">
                    <span className="rounded-full border border-white/25 bg-black/35 px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.12em] text-white/85">
                        {scopeName} · {stats.total} suites
                    </span>
                    <dl className="flex items-end gap-6">
                        <div className="text-right">
                            <dt className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-white/65">Occupancy</dt>
                            <dd className="mt-0.5 text-[24px] font-extrabold leading-none tabular-nums text-white">{stats.occupancy}%</dd>
                        </div>
                        <div className="text-right">
                            <dt className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-white/65">Ready</dt>
                            <dd className="mt-0.5 text-[24px] font-extrabold leading-none tabular-nums text-emerald-300">{stats.ready}</dd>
                        </div>
                    </dl>
                    </div>
                </div>
            </section>

            {/* ── READINESS + SHIFT ACTIVITY ─────────────────────────────── */}
            <div className="grid gap-3.5 xl:grid-cols-[minmax(0,1.45fr)_minmax(0,1fr)]">
                <section aria-label="Check-in readiness" className="rounded-xl border border-fg/10 bg-shell-850 px-4 py-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                            <p className="font-mono text-[26px] font-bold leading-none tabular-nums text-fg">{stats.readyPct}%</p>
                            <h2 className="mt-1 text-[13px] font-bold text-fg">Check-in readiness</h2>
                            <p className="mt-0.5 text-[11.5px] font-medium text-fg-muted">
                                <b className="font-bold text-fg-2">{stats.ready}</b> of <b className="font-bold text-fg-2">{stats.total}</b> suites ready to sell · <b className="font-bold text-fg-2">{stats.needTurnover}</b> need turnover
                            </p>
                        </div>
                        <span className="shrink-0 rounded-full border border-fg/[0.12] bg-fg/[0.04] px-2 py-0.5 font-mono text-[9px] font-bold uppercase tracking-[0.1em] text-fg-muted">
                            {scopeName} · {stats.total}
                        </span>
                    </div>

                    <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-fg/[0.07] pt-3">
                        <div>
                            <dt className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-fg-subtle">Occupancy</dt>
                            <dd className="font-mono text-[15px] font-bold tabular-nums text-fg">{stats.occupancy}%</dd>
                        </div>
                        <div>
                            <dt className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-fg-subtle">Ready to sell</dt>
                            <dd className="font-mono text-[15px] font-bold tabular-nums text-emerald-600">{stats.ready}</dd>
                        </div>
                        <div>
                            <dt className="font-mono text-[9.5px] uppercase tracking-[0.12em] text-fg-subtle">Maint / DND</dt>
                            <dd className="font-mono text-[15px] font-bold tabular-nums text-violet-600">{stats.maint}</dd>
                        </div>
                    </dl>

                    <div className="mt-3 flex h-2 overflow-hidden rounded-full bg-fg/[0.07]" role="img" aria-label={`Suite status distribution: ${stats.ready} clean, ${stats.cleaning} in progress, ${stats.dirty} dirty, ${stats.occupied} occupied, ${stats.maint} maintenance or DND`}>
                        {[
                            ['bg-emerald-500', stats.clean],
                            ['bg-amber-500', stats.cleaning],
                            ['bg-rose-500', stats.dirty],
                            ['bg-sky-500', stats.occupied],
                            ['bg-violet-500', stats.maint]
                        ].filter(([, value]) => value > 0).map(([tone, value]) => (
                            <span key={tone} className={`${tone} h-full`} style={{ width: `${(value / Math.max(1, stats.total)) * 100}%` }}></span>
                        ))}
                    </div>
                </section>

                <section aria-label="Today's shift activity" className="rounded-xl border border-fg/10 bg-shell-850 px-4 py-3.5">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="text-[13px] font-bold text-fg">Today's shift activity</h2>
                        <span className="rounded-full border border-fg/[0.1] bg-fg/[0.04] px-2 py-0.5 font-mono text-[9.5px] font-bold uppercase tracking-[0.12em] text-fg-muted">{shift.chip}</span>
                    </div>
                    <dl className="mt-3 grid grid-cols-3 gap-2">
                        {[
                            { label: 'Check-ins', value: checkInsToday },
                            { label: 'Check-outs', value: checkOutsToday.length },
                            { label: 'Turned', value: turnedToday }
                        ].map(item => (
                            <div key={item.label} className="rounded-lg bg-fg/[0.03] px-2.5 py-2">
                                <dt className="text-[10px] font-semibold uppercase tracking-[0.08em] text-fg-muted">{item.label}</dt>
                                <dd className="mt-0.5 font-mono text-[19px] font-bold leading-none tabular-nums text-fg">{item.value}</dd>
                            </div>
                        ))}
                    </dl>
                    <p className="mt-2.5 text-[10.5px] font-medium text-fg-subtle">
                        {signedIn > 0 ? `${signedIn} QR sign-in${signedIn === 1 ? '' : 's'} on file today` : 'No QR sign-ins yet today'}
                    </p>
                </section>
            </div>

            {/* ── BOARD FILTERS ─────────────────────────────────────────── */}
            <section aria-label="Board filters" className="rounded-xl border border-fg/10 bg-shell-850 px-3 py-2.5">
                <div className="flex flex-wrap items-center gap-2">
                    {!oyoView && (
                    <div role="group" aria-label="Property" className="flex max-w-full overflow-x-auto rounded-lg bg-fg/[0.05] p-1">
                        {propertyOptions.map(option => {
                            const active = property === option.id;
                            return (
                                <button
                                    key={option.id}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => onPropertyChange?.(option.id)}
                                    className={`min-h-8 shrink-0 cursor-pointer rounded-md px-2.5 py-1 text-[11.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 ${active ? 'bg-brand-600 text-white' : 'text-fg-muted hover:text-fg'}`}
                                >
                                    {option.label} <span className="tabular-nums opacity-80">({option.count})</span>
                                </button>
                            );
                        })}
                    </div>
                    )}
                    {oyoView && (
                        <span className="rounded-md border border-violet-500/40 bg-violet-500/10 px-2 py-1 font-mono text-[10px] font-bold uppercase tracking-[0.1em] text-violet-800">
                            OYO garage rooms
                        </span>
                    )}
                    {onOpenPropertyMap && (
                        <button type="button" onClick={onOpenPropertyMap} className={TOOL}>
                            <i className="fa-solid fa-map text-[10px]" aria-hidden="true"></i> Property Map
                        </button>
                    )}
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-fg/[0.07] pt-2">
                    <div role="group" aria-label="Wing filter" className="flex max-w-full gap-1 overflow-x-auto">
                        {[{ label: 'All Wings', count: viewRooms.length }, ...wings].map(option => {
                            const active = wing === option.label || (option.label === 'All Wings' && wing === 'ALL');
                            const value = option.label === 'All Wings' ? 'ALL' : option.label;
                            return (
                                <button
                                    key={option.label}
                                    type="button"
                                    aria-pressed={active}
                                    onClick={() => setWing(value)}
                                    className={`min-h-8 shrink-0 cursor-pointer whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 ${active ? 'border-fg/20 bg-fg/[0.09] text-fg' : 'border-transparent text-fg-muted hover:bg-fg/[0.05] hover:text-fg'}`}
                                >
                                    {option.label} <span className="tabular-nums opacity-70">({option.count})</span>
                                </button>
                            );
                        })}
                    </div>

                    <button
                        type="button"
                        aria-pressed={walkInOnly}
                        onClick={() => setWalkInOnly(value => !value)}
                        className={`min-h-8 cursor-pointer whitespace-nowrap rounded-md border px-2.5 py-1 text-[11px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 ${walkInOnly ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-emerald-600/40 text-emerald-700 hover:bg-emerald-500/10'}`}
                    >
                        <i className="fa-solid fa-key mr-1 text-[9px]" aria-hidden="true"></i> Walk-In Ready Only
                    </button>

                    <span className="ml-auto font-mono text-[11px] font-semibold tabular-nums text-fg-muted">
                        {visible.length} <span className="text-fg-subtle">/</span> {stats.total} suites
                    </span>
                </div>
            </section>

            {/* ── GUEST REQUESTS ────────────────────────────────────────── */}
            {openGuestRequests.length > 0 && (
                <section aria-label="Guest requests" className="rounded-xl border border-amber-500/30 bg-shell-850 px-4 py-3">
                    <div className="flex items-center justify-between gap-2">
                        <h2 className="flex items-center gap-2 text-[12.5px] font-bold text-fg">
                            <i className="fa-solid fa-bell text-[11px] text-amber-600" aria-hidden="true"></i> Guest requests waiting
                        </h2>
                        <span className="rounded-full bg-amber-500/15 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-700">{openGuestRequests.length} open</span>
                    </div>
                    <ul className="mt-2.5 grid gap-1.5 sm:grid-cols-2 xl:grid-cols-3">
                        {openGuestRequests.map(request => (
                            <li key={request.id} className="flex items-center justify-between gap-2 rounded-lg border border-amber-500/20 bg-amber-500/[0.06] px-2.5 py-2">
                                <div className="min-w-0">
                                    <p className="truncate text-[11px] font-bold text-fg">Suite {request.roomId} · {request.label}</p>
                                    <p className="text-[10px] font-medium text-amber-700">{formatElapsed(request.requestTimestamp)}</p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => onResolveGuestRequest?.(request.id)}
                                    aria-label={`Mark the request for Suite ${request.roomId} done`}
                                    className="shrink-0 cursor-pointer rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-700 transition hover:bg-emerald-500/20"
                                >
                                    <i className="fa-solid fa-check" aria-hidden="true"></i>
                                </button>
                            </li>
                        ))}
                    </ul>
                </section>
            )}

            {/* ── ROOM TURNOVER BOARD ───────────────────────────────────── */}
            <section
                aria-label="Room turnover board"
                className={`space-y-4 ${oyoView ? 'rounded-xl border border-violet-500/35 bg-violet-500/[0.04] p-3' : ''}`}
            >
                {groups.map(group => group.list.length > 0 && (
                    <div key={group.key}>
                        <div className="mb-2 flex items-center gap-2 border-b border-fg/[0.08] pb-1.5">
                            <span className={`h-2 w-2 rounded-full ${group.dot}`} aria-hidden="true"></span>
                            <h2 className="text-[13px] font-extrabold tracking-tight text-fg">{group.label}</h2>
                            <span className={`rounded-full border px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums ${group.chip}`}>{group.list.length}</span>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                            {group.list.map(room => (
                                <SuiteCard
                                    key={room.id}
                                    room={room}
                                    now={now}
                                    showInternal={!oyoView}
                                    guestName={guestFor(room)}
                                    balance={folioTotals(getFolio(ledger, room.id)).balance}
                                    onOpenEdit={onOpenEdit}
                                    onOpenQc={onOpenQc}
                                    onChangeStatus={onChangeStatus}
                                    onCheckout={onCheckout}
                                    onCheckInRoom={onCheckInRoom}
                                    onMoveGuest={onMoveGuest}
                                />
                            ))}
                        </div>
                    </div>
                ))}

                {groups.every(group => group.list.length === 0) && (
                    <div className="rounded-xl border border-dashed border-fg/15 bg-shell-850 px-6 py-12 text-center">
                        <h3 className="text-[15px] font-bold text-fg">No suites match these filters</h3>
                        <p className="mx-auto mt-1.5 max-w-sm text-[11.5px] leading-relaxed text-fg-muted">Clear the wing, walk-in or search filter to see the whole property again.</p>
                        <button
                            type="button"
                            onClick={() => { setWing('ALL'); setWalkInOnly(false); setSearch(''); }}
                            className="mt-4 cursor-pointer rounded-lg bg-brand-600 px-4 py-2 text-[11.5px] font-bold text-white hover:bg-brand-500"
                        >
                            Reset filters
                        </button>
                    </div>
                )}
            </section>

        </div>
    );
}
