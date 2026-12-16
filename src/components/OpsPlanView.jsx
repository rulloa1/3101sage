import React, { useEffect, useMemo, useState } from 'react';
import { planTurnovers } from '../services/turnoverPlanService';
import { dayCloseExceptions, dayCloseSummary, describeException } from '../services/dayCloseService';
import { roomHealth, CATEGORY_LABELS } from '../services/roomHealthService';

// TODAY'S PLAN
// Three things no off-the-shelf system gives a small property out of the box,
// all worked out on this device from data the app already keeps:
//   1. Clean next: the dirty suites in the order that gets today's guests in.
//   2. Close the day: only what is wrong, before the shift hands over.
//   3. Room health: suites where the same repair keeps coming back.

const KPI = 'rounded-xl border border-fg/[0.07] bg-shell-850 px-4 py-3';
const CARD = 'rounded-xl border border-fg/[0.07] bg-shell-850 p-4';
const BTN = 'inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[10.5px] font-bold transition active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60';

const T = {
    en: {
        eyebrow: 'Worked out live from the board, bookings, folios and repairs',
        title: "Today's Plan",
        intro: 'What to clean first, what to fix before the shift ends, and which suites keep breaking. Nothing here leaves this device.',
        kpiNext: 'Clean next', kpiReady: 'Ready now', kpiShort: 'Suites short', kpiClose: 'To fix tonight', kpiRepeat: 'Repeat-repair suites',
        cleanTitle: 'Clean next', cleanSub: 'Dirty suites in the order that gets today’s guests into rooms soonest.',
        shortBanner: n => `${n} arriving guest${n === 1 ? '' : 's'} with no suite yet and not enough clean suites. The ${n === 1 ? 'suite' : 'suites'} marked “Needed for arrivals” cover${n === 1 ? 's' : ''} them.`,
        noneDirty: 'No dirty suites. Housekeeping is caught up.',
        inProgress: n => `${n} being cleaned now`,
        start: 'Start cleaning', details: 'Details', showAll: n => `Show all ${n}`, showLess: 'Show less',
        reasons: {
            'guest-waiting': 'Guest waiting for key', 'arrival-today': 'Arrival booked today', 'needed-for-arrivals': 'Needed for arrivals',
            'early-checkin': 'Early check-in', vip: 'VIP', 'arrival-tomorrow': 'Arrival tomorrow', 'late-checkout': 'Late checkout, guest still in'
        },
        closeTitle: 'Close the day', closeSub: 'Bookings, board, folios, cash and repairs checked against each other. Only problems are listed.',
        allClear: 'All clear. Nothing to fix before handover.', copy: 'Copy for handover', copied: 'Copied for handover',
        open: { reservations: 'Bookings', ledger: 'Cash & Folios', maintenance: 'Repairs', room: 'Open suite' },
        severity: { high: 'Urgent', medium: 'Check', low: 'FYI' },
        healthTitle: 'Room health', healthSub: d => `Repairs in the last ${d} days, by suite. Same problem twice means fix the cause, not the symptom.`,
        healthEmpty: 'No repairs logged in this window. Repairs logged in Maintenance show up here.',
        colSuite: 'Suite', colRepairs: 'Repairs', colRepeat: 'Keeps coming back', colCost: 'Cost', colFix: 'Avg fix', colOpen: 'Open',
        healthTotal: (c, top) => `$${c.toLocaleString()} spent on suite repairs${top ? `; most common: ${top}` : ''}.`
    },
    es: {
        eyebrow: 'Calculado en vivo con el tablero, reservas, folios y reparaciones',
        title: 'Plan del día',
        intro: 'Qué limpiar primero, qué corregir antes del cambio de turno y qué suites se siguen dañando. Nada sale de este dispositivo.',
        kpiNext: 'Limpiar primero', kpiReady: 'Listas ya', kpiShort: 'Faltan suites', kpiClose: 'Por corregir hoy', kpiRepeat: 'Suites con fallas repetidas',
        cleanTitle: 'Limpiar primero', cleanSub: 'Suites sucias en el orden que acomoda antes a los huéspedes de hoy.',
        shortBanner: n => `${n} llegada${n === 1 ? '' : 's'} sin suite asignada y no hay suficientes suites limpias. Las marcadas “Necesaria para llegadas” las cubren.`,
        noneDirty: 'No hay suites sucias. Limpieza está al día.',
        inProgress: n => `${n} en limpieza ahora`,
        start: 'Empezar limpieza', details: 'Detalles', showAll: n => `Ver las ${n}`, showLess: 'Ver menos',
        reasons: {
            'guest-waiting': 'Huésped esperando llave', 'arrival-today': 'Llegada reservada hoy', 'needed-for-arrivals': 'Necesaria para llegadas',
            'early-checkin': 'Check-in temprano', vip: 'VIP', 'arrival-tomorrow': 'Llegada mañana', 'late-checkout': 'Salida tarde, huésped adentro'
        },
        closeTitle: 'Cierre del día', closeSub: 'Reservas, tablero, folios, efectivo y reparaciones comparados entre sí. Solo se listan los problemas.',
        allClear: 'Todo en orden. Nada que corregir antes del cambio de turno.', copy: 'Copiar para el turno', copied: 'Copiado para el turno',
        open: { reservations: 'Reservas', ledger: 'Caja y folios', maintenance: 'Reparaciones', room: 'Abrir suite' },
        severity: { high: 'Urgente', medium: 'Revisar', low: 'Info' },
        healthTitle: 'Salud de las suites', healthSub: d => `Reparaciones de los últimos ${d} días por suite. El mismo problema dos veces: arregle la causa.`,
        healthEmpty: 'No hay reparaciones en este periodo. Las que se registren en Mantenimiento aparecen aquí.',
        colSuite: 'Suite', colRepairs: 'Reparaciones', colRepeat: 'Se repite', colCost: 'Costo', colFix: 'Prom. arreglo', colOpen: 'Abiertas',
        healthTotal: (c, top) => `$${c.toLocaleString()} gastados en reparaciones${top ? `; lo más común: ${top}` : ''}.`
    }
};

const REASON_TONE = {
    'guest-waiting': 'border-rose-500/40 bg-rose-500/10 text-rose-700',
    'arrival-today': 'border-sky-500/40 bg-sky-500/10 text-sky-700',
    'needed-for-arrivals': 'border-amber-500/40 bg-amber-500/10 text-amber-700',
    'early-checkin': 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700',
    vip: 'border-violet-500/40 bg-violet-500/10 text-violet-700',
    'arrival-tomorrow': 'border-fg/15 bg-fg/[0.04] text-fg-muted',
    'late-checkout': 'border-fg/15 bg-fg/[0.04] text-fg-muted'
};

const SEVERITY_TONE = {
    high: 'bg-rose-500/15 text-rose-700',
    medium: 'bg-amber-500/15 text-amber-700',
    low: 'bg-fg/[0.06] text-fg-muted'
};

// Where each exception is fixed.
const TARGET = {
    'no-show': 'reservations', 'arrival-pending': 'reservations', overstay: 'reservations', 'late-departure': 'reservations',
    'board-shows-empty': 'room', 'occupied-no-booking': 'reservations',
    'balance-on-empty-suite': 'ledger', 'cash-not-dropped': 'ledger',
    'long-clean': 'room', 'overdue-repair': 'maintenance'
};

const QUEUE_PREVIEW = 8;

function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) return navigator.clipboard.writeText(text);
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    try { document.execCommand('copy'); } finally { document.body.removeChild(area); }
    return Promise.resolve();
}

export default function OpsPlanView({
    rooms = [],
    reservations = [],
    ledger = null,
    tickets = [],
    currentLang = 'en',
    onChangeStatus,
    onOpenEdit,
    onGoTo,
    showToast
}) {
    const t = T[currentLang] || T.en;
    const [now, setNow] = useState(() => Date.now());
    const [showAll, setShowAll] = useState(false);

    // Close-the-day rules depend on the clock (checkout hour, arrival cutoff).
    useEffect(() => {
        const timer = setInterval(() => setNow(Date.now()), 60000);
        return () => clearInterval(timer);
    }, []);

    const plan = useMemo(() => planTurnovers({ rooms, reservations }), [rooms, reservations]);
    const exceptions = useMemo(() => dayCloseExceptions({ rooms, reservations, ledger, tickets, now }), [rooms, reservations, ledger, tickets, now]);
    const health = useMemo(() => roomHealth(tickets, { now }), [tickets, now]);
    const labels = CATEGORY_LABELS[currentLang] || CATEGORY_LABELS.en;

    const queue = showAll ? plan.queue : plan.queue.slice(0, QUEUE_PREVIEW);
    const urgent = exceptions.filter(e => e.severity === 'high').length;
    // FYI lines (low) stay in the list but do not count as something to fix.
    const toFix = exceptions.filter(e => e.severity !== 'low').length;

    const handleCopy = () => {
        copyText(dayCloseSummary(exceptions))
            .then(() => showToast && showToast(t.copied, 'fa-clipboard-check text-emerald-400'))
            .catch(() => {});
    };

    const openFor = (e) => {
        const target = TARGET[e.kind];
        if (target === 'room' && e.roomId != null) onOpenEdit && onOpenEdit(e.roomId);
        else if (target && target !== 'room') onGoTo && onGoTo(target);
    };

    return (
        <section className="space-y-3.5" aria-label={t.title}>
            <header>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-subtle">{t.eyebrow}</p>
                <h2 className="mt-1 font-display text-[26px] leading-none text-fg">{t.title}</h2>
                <p className="mt-1.5 max-w-2xl text-[11.5px] text-fg-muted">{t.intro}</p>
            </header>

            <div className="grid grid-cols-2 gap-2.5 xl:grid-cols-5">
                <div className={KPI}><p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{t.kpiNext}</p><p className="mt-1 font-display text-[22px] tabular-nums text-fg">{plan.queue.length}</p></div>
                <div className={KPI}><p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{t.kpiReady}</p><p className="mt-1 font-display text-[22px] tabular-nums text-emerald-600">{plan.ready}</p></div>
                <div className={KPI}><p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{t.kpiShort}</p><p className={`mt-1 font-display text-[22px] tabular-nums ${plan.short ? 'text-amber-600' : 'text-fg'}`}>{plan.short}</p></div>
                <div className={KPI}><p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{t.kpiClose}</p><p className={`mt-1 font-display text-[22px] tabular-nums ${urgent ? 'text-rose-600' : 'text-fg'}`}>{toFix}</p></div>
                <div className={KPI}><p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{t.kpiRepeat}</p><p className={`mt-1 font-display text-[22px] tabular-nums ${health.flagged ? 'text-violet-600' : 'text-fg'}`}>{health.flagged}</p></div>
            </div>

            <div className="grid gap-3.5 xl:grid-cols-2">
                {/* CLEAN NEXT */}
                <section className={CARD} aria-label={t.cleanTitle}>
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <h3 className="flex items-center gap-2 text-[14px] font-bold text-fg"><i className="fa-solid fa-route text-brand-500" aria-hidden="true"></i>{t.cleanTitle}</h3>
                            <p className="mt-0.5 text-[11px] text-fg-muted">{t.cleanSub}</p>
                        </div>
                        {plan.inProgress > 0 && (
                            <span className="shrink-0 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-700">{t.inProgress(plan.inProgress)}</span>
                        )}
                    </div>

                    {plan.short > 0 && (
                        <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-[11px] font-semibold text-amber-800">
                            <i className="fa-solid fa-triangle-exclamation mr-1.5" aria-hidden="true"></i>{t.shortBanner(plan.short)}
                        </p>
                    )}

                    {plan.queue.length === 0 ? (
                        <p className="mt-4 text-[12px] text-fg-muted">{t.noneDirty}</p>
                    ) : (
                        <ol className="mt-3 divide-y divide-fg/[0.06]">
                            {queue.map((item, index) => (
                                <li key={item.room.id} className="flex flex-wrap items-center gap-2 py-2">
                                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-fg/[0.07] font-mono text-[10.5px] font-bold text-fg-2">{index + 1}</span>
                                    <span className="min-w-[88px]">
                                        <span className="block text-[13px] font-extrabold text-fg">Suite {item.room.id}</span>
                                        <span className="block truncate text-[10px] text-fg-subtle">{item.room.type}</span>
                                    </span>
                                    <span className="flex min-w-0 flex-1 flex-wrap gap-1">
                                        {item.reasons.map(reason => (
                                            <span key={reason} className={`rounded-full border px-2 py-0.5 text-[9.5px] font-bold ${REASON_TONE[reason] || ''}`}>{t.reasons[reason]}</span>
                                        ))}
                                    </span>
                                    <span className="flex gap-1.5">
                                        <button type="button" onClick={() => onChangeStatus && onChangeStatus(item.room.id, 'cleaning')} className={`${BTN} bg-amber-500 text-[#231500] hover:bg-amber-400`}>
                                            <i className="fa-solid fa-stopwatch" aria-hidden="true"></i>{t.start}
                                        </button>
                                        <button type="button" onClick={() => onOpenEdit && onOpenEdit(item.room.id)} className={`${BTN} border border-fg/15 text-fg hover:bg-fg/[0.06]`}>{t.details}</button>
                                    </span>
                                </li>
                            ))}
                        </ol>
                    )}
                    {plan.queue.length > QUEUE_PREVIEW && (
                        <button type="button" onClick={() => setShowAll(v => !v)} className={`${BTN} mt-2 text-brand-600 hover:bg-fg/[0.05]`}>
                            {showAll ? t.showLess : t.showAll(plan.queue.length)}
                        </button>
                    )}
                </section>

                {/* CLOSE THE DAY */}
                <section className={CARD} aria-label={t.closeTitle}>
                    <div className="flex items-start justify-between gap-2">
                        <div>
                            <h3 className="flex items-center gap-2 text-[14px] font-bold text-fg"><i className="fa-solid fa-moon text-brand-500" aria-hidden="true"></i>{t.closeTitle}</h3>
                            <p className="mt-0.5 text-[11px] text-fg-muted">{t.closeSub}</p>
                        </div>
                        <button type="button" onClick={handleCopy} className={`${BTN} shrink-0 bg-brand-600 text-white hover:bg-brand-500`}>
                            <i className="fa-solid fa-copy" aria-hidden="true"></i>{t.copy}
                        </button>
                    </div>

                    {exceptions.length === 0 ? (
                        <p className="mt-4 flex items-center gap-2 text-[12px] font-semibold text-emerald-700">
                            <i className="fa-solid fa-circle-check" aria-hidden="true"></i>{t.allClear}
                        </p>
                    ) : (
                        <ul className="mt-3 divide-y divide-fg/[0.06]">
                            {exceptions.map((e, i) => {
                                const target = TARGET[e.kind];
                                const canOpen = target === 'room' ? e.roomId != null : Boolean(target);
                                return (
                                    <li key={`${e.kind}-${e.reservationId || e.ticketId || e.roomId || i}`} className="flex items-start gap-2 py-2">
                                        <span className={`mt-0.5 shrink-0 rounded px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide ${SEVERITY_TONE[e.severity]}`}>{t.severity[e.severity]}</span>
                                        <span className="min-w-0 flex-1 text-[12px] text-fg-2">{describeException(e, currentLang)}</span>
                                        {canOpen && (
                                            <button type="button" onClick={() => openFor(e)} className={`${BTN} shrink-0 border border-fg/15 text-fg hover:bg-fg/[0.06]`}>
                                                {t.open[target]}<i className="fa-solid fa-arrow-right text-[9px]" aria-hidden="true"></i>
                                            </button>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>
            </div>

            {/* ROOM HEALTH */}
            <section className={CARD} aria-label={t.healthTitle}>
                <h3 className="flex items-center gap-2 text-[14px] font-bold text-fg"><i className="fa-solid fa-heart-pulse text-brand-500" aria-hidden="true"></i>{t.healthTitle}</h3>
                <p className="mt-0.5 text-[11px] text-fg-muted">{t.healthSub(health.days)}</p>
                {health.rooms.length === 0 ? (
                    <p className="mt-4 text-[12px] text-fg-muted">{t.healthEmpty}</p>
                ) : (
                    <>
                        <p className="mt-2 text-[11.5px] font-semibold text-fg-2">{t.healthTotal(health.totalCost, health.topCategory ? labels[health.topCategory] : null)}</p>
                        <div className="mt-2 overflow-x-auto">
                            <table className="w-full min-w-[560px] text-left text-[12px]">
                                <thead>
                                    <tr className="text-[9.5px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">
                                        <th className="px-3 py-2">{t.colSuite}</th><th className="px-3 py-2">{t.colRepairs}</th><th className="px-3 py-2">{t.colRepeat}</th>
                                        <th className="px-3 py-2">{t.colCost}</th><th className="px-3 py-2">{t.colFix}</th><th className="px-3 py-2">{t.colOpen}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-fg/[0.06]">
                                    {health.rooms.slice(0, 12).map(r => (
                                        <tr key={r.roomId} className={r.repeats.length ? 'bg-violet-500/[0.05]' : ''}>
                                            <td className="px-3 py-2 font-bold text-fg">
                                                <button type="button" onClick={() => onOpenEdit && onOpenEdit(r.roomId)} className="cursor-pointer hover:underline">Suite {r.roomId}</button>
                                            </td>
                                            <td className="px-3 py-2 tabular-nums">{r.count}</td>
                                            <td className="px-3 py-2">
                                                {r.repeats.length
                                                    ? r.repeats.map(cat => (
                                                        <span key={cat} className="mr-1 rounded-full border border-violet-500/40 bg-violet-500/10 px-2 py-0.5 text-[9.5px] font-bold text-violet-700">
                                                            {labels[cat]} ×{r.byCategory[cat]}
                                                        </span>
                                                    ))
                                                    : <span className="text-fg-subtle">—</span>}
                                            </td>
                                            <td className="px-3 py-2 tabular-nums">${r.cost.toLocaleString()}</td>
                                            <td className="px-3 py-2 tabular-nums">{r.avgFixHours == null ? '—' : `${r.avgFixHours} h`}</td>
                                            <td className={`px-3 py-2 tabular-nums ${r.open ? 'font-bold text-rose-600' : ''}`}>{r.open}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </>
                )}
            </section>
        </section>
    );
}
