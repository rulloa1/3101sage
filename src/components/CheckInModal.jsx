import React, { useEffect, useMemo, useState } from 'react';
import { SOURCES, SOURCE_LABELS } from '../services/reservationService';
import { PROPERTY } from '../constants/brand';
import { ID_TYPES, PAYMENT_METHODS, SAGE_STAY_PLANS, SAGE_NIGHTLY_RATE, checkInChecklist, checkOutDate, idLastFour, quoteStay } from '../services/checkInService';
import { propertyOf } from '../constants/properties';

const OYO_DEFAULT_RATE = 132;

const FIELD = 'w-full min-h-11 rounded-md border border-fg/[0.1] bg-fg/[0.04] px-2.5 py-2 text-sm font-medium text-fg-2 placeholder:text-fg-subtle outline-none transition focus:border-brand-500/50 focus:bg-fg/[0.06] focus:ring-2 focus:ring-brand-500/20 [&_option]:bg-shell-850 [&_option]:text-fg-2';
const LABEL = 'mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted';
const CHECK = 'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-fg/[0.08] bg-fg/[0.03] px-3 py-2 text-[13px] font-medium text-fg-2 transition hover:bg-fg/[0.06]';

const T = {
    en: {
        title: 'Check in a guest',
        subtitle: 'Walk-in or arriving guest',
        suite: 'Ready suite',
        noReady: 'No suite is inspected and ready. Finish a QC first.',
        guest: 'Guest name',
        phone: 'Phone',
        nights: 'Nights',
        rate: 'Nightly rate',
        source: 'Booked through',
        payment: 'Payment',
        full: 'Full verification',
        fullHint: 'ID, age, deposit hold and house rules',
        idType: 'ID type',
        idLast4: 'Last 4 of ID',
        idLast4Hint: 'Only the last 4 are kept. Never type the full number.',
        idMatches: 'Photo on the ID matches the guest',
        age: 'Guest is 21 or older',
        deposit: 'Deposit hold',
        depositHeld: 'Hold taken on the card or in cash',
        keycards: 'Keycards',
        rules: `Told the guest: check-out ${PROPERTY.checkOut}, house rules`,
        summary: 'Stay summary',
        checkOut: 'Check-out',
        room: 'Room',
        tax: 'Hotel tax 17%',
        taxExempt: 'Hotel tax (30+ nights, exempt)',
        total: 'Total',
        due: 'Due at desk',
        hold: 'Deposit hold (not charged)',
        cancel: 'Cancel',
        submit: 'Check in & hand keys',
        notReady: 'Finish the checklist to check in'
    },
    es: {
        title: 'Registrar huésped',
        subtitle: 'Walk-in o llegada',
        suite: 'Suite lista',
        noReady: 'No hay suites inspeccionadas y listas. Termine un QC primero.',
        guest: 'Nombre del huésped',
        phone: 'Teléfono',
        nights: 'Noches',
        rate: 'Tarifa por noche',
        source: 'Reservado por',
        payment: 'Pago',
        full: 'Verificación completa',
        fullHint: 'ID, edad, depósito y reglas',
        idType: 'Tipo de ID',
        idLast4: 'Últimos 4 del ID',
        idLast4Hint: 'Solo se guardan los últimos 4. Nunca escriba el número completo.',
        idMatches: 'La foto del ID coincide con el huésped',
        age: 'El huésped tiene 21 años o más',
        deposit: 'Depósito',
        depositHeld: 'Depósito retenido en tarjeta o efectivo',
        keycards: 'Llaves',
        rules: `Se explicó: salida ${PROPERTY.checkOut}, reglas de la casa`,
        summary: 'Resumen de estadía',
        checkOut: 'Salida',
        room: 'Habitación',
        tax: 'Impuesto hotelero 17%',
        taxExempt: 'Impuesto (30+ noches, exento)',
        total: 'Total',
        due: 'A cobrar',
        hold: 'Depósito (no se cobra)',
        cancel: 'Cancelar',
        submit: 'Registrar y entregar llaves',
        notReady: 'Complete la lista para registrar'
    }
};

const money = (n) => `$${Number(n || 0).toFixed(2)}`;

export default function CheckInModal({ isOpen, rooms, preselectRoomId = null, currentLang = 'en', dict, onClose, onSubmit }) {
    const t = T[currentLang] || T.en;
    const readyRooms = useMemo(() => rooms.filter(room => room.status === 'clean'), [rooms]);

    const [roomId, setRoomId] = useState('');
    const [guestName, setGuestName] = useState('');
    const [phone, setPhone] = useState('');
    const [nights, setNights] = useState(1);
    const [rate, setRate] = useState(OYO_DEFAULT_RATE);
    const [plan, setPlan] = useState('nightly');
    const [source, setSource] = useState('walk-in');
    const [payment, setPayment] = useState('card');
    const [full, setFull] = useState(false);
    const [idType, setIdType] = useState('tx-dl');
    const [idLast4, setIdLast4] = useState('');
    const [idMatches, setIdMatches] = useState(false);
    const [ageConfirmed, setAgeConfirmed] = useState(false);
    const [deposit, setDeposit] = useState(50);
    const [depositHeld, setDepositHeld] = useState(false);
    const [keycards, setKeycards] = useState(2);
    const [rulesAcknowledged, setRulesAcknowledged] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!isOpen) return;
        const pre = preselectRoomId != null && readyRooms.some(r => r.id === preselectRoomId) ? preselectRoomId : readyRooms[0]?.id;
        setRoomId(pre != null ? String(pre) : '');
        const preRoom = readyRooms.find(r => r.id === pre);
        setGuestName(''); setPhone(''); setNights(1); setPlan('nightly');
        setRate(preRoom && propertyOf(preRoom) === 'sage' ? SAGE_NIGHTLY_RATE : OYO_DEFAULT_RATE);
        setSource('walk-in'); setPayment('card');
        setFull(false); setIdType('tx-dl'); setIdLast4(''); setIdMatches(false); setAgeConfirmed(false);
        setDeposit(50); setDepositHeld(false); setKeycards(2); setRulesAcknowledged(false); setError(null);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isOpen, preselectRoomId]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (event) => { if (event.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    if (!isOpen) return null;

    const room = readyRooms.find(r => String(r.id) === roomId) || null;
    const isSage = Boolean(room && propertyOf(room) === 'sage');
    // Weekly / bi-weekly / monthly plans are for the Sage Rd suites only.
    const activePlan = isSage && plan !== 'nightly' ? plan : null;
    const quote = quoteStay({ nights, rate, deposit: full ? deposit : 0, payment, plan: activePlan });
    const es = currentLang === 'es';

    const chooseRoom = (value) => {
        setRoomId(value);
        const next = readyRooms.find(r => String(r.id) === value);
        const nextSage = Boolean(next && propertyOf(next) === 'sage');
        // Swap the default nightly rate when moving between the two sides,
        // unless the desk already typed its own rate.
        if (Number(rate) === SAGE_NIGHTLY_RATE || Number(rate) === OYO_DEFAULT_RATE) {
            setRate(nextSage ? SAGE_NIGHTLY_RATE : OYO_DEFAULT_RATE);
        }
        if (!nextSage) setPlan('nightly');
    };
    const checklist = checkInChecklist({
        room, guestName, full, idType, idLast4: idLastFour(idLast4), idMatches, ageConfirmed,
        depositHeld: depositHeld || Number(deposit) === 0, rulesAcknowledged
    });

    const handleSubmit = (event) => {
        event.preventDefault();
        if (!checklist.ready || !room) return;
        const problem = onSubmit({
            room, guestName, phone, nights: quote.nights, rate: quote.rate, plan: activePlan, source, payment, full,
            idType, idLast4: idLastFour(idLast4), ageConfirmed, deposit: full ? quote.deposit : 0,
            keycards: full ? Number(keycards) || 0 : 0
        });
        if (problem) { setError(problem); return; }
        onClose();
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="checkin-modal-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-3 backdrop-blur-sm sm:p-4"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className="animate-scaleIn max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-xl border border-fg/[0.08] bg-shell-850 p-5 shadow-rail sm:p-6">
                <div className="flex items-center justify-between gap-3 border-b border-fg/[0.07] pb-3">
                    <div className="flex items-center gap-2.5">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-emerald-500/25 bg-emerald-500/15 text-lg text-emerald-300">
                            <i className="fa-solid fa-id-card" aria-hidden="true"></i>
                        </div>
                        <div>
                            <h3 id="checkin-modal-title" className="font-display text-[21px] leading-none text-fg">{t.title}</h3>
                            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">{t.subtitle}</p>
                        </div>
                    </div>
                    <button type="button" onClick={onClose} aria-label={t.cancel} className="flex h-11 w-11 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-fg/[0.07] hover:text-fg">
                        <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                </div>

                {readyRooms.length === 0 ? (
                    <p className="mt-5 rounded-md border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-amber-200">{t.noReady}</p>
                ) : (
                    <form onSubmit={handleSubmit} className="mt-4 grid gap-5 md:grid-cols-[1fr_17rem]">
                        <div className="space-y-3">
                            <div>
                                <label htmlFor="ci-room" className={LABEL}>{t.suite}</label>
                                <select id="ci-room" value={roomId} onChange={(e) => chooseRoom(e.target.value)} className={`${FIELD} font-semibold`}>
                                    {readyRooms.map(r => (
                                        <option key={r.id} value={r.id}>{dict.suiteLabel} {r.id} · {r.type}</option>
                                    ))}
                                </select>
                            </div>
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label htmlFor="ci-guest" className={LABEL}>{t.guest}</label>
                                    <input id="ci-guest" type="text" value={guestName} onChange={(e) => setGuestName(e.target.value)} autoComplete="off" required className={FIELD} />
                                </div>
                                <div>
                                    <label htmlFor="ci-phone" className={LABEL}>{t.phone}</label>
                                    <input id="ci-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="off" className={FIELD} />
                                </div>
                            </div>
                            {isSage && (
                                <div>
                                    <p id="ci-plan-label" className={LABEL}>{es ? 'Plan de estancia (Suites Sage Rd)' : 'Stay plan (Sage Rd suites)'}</p>
                                    <div role="radiogroup" aria-labelledby="ci-plan-label" className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                                        {SAGE_STAY_PLANS.map(p => {
                                            const active = plan === p.id;
                                            const price = p.total ? '$' + p.total : '$' + (Number(rate) || 0) + (es ? '/noche' : '/night');
                                            const length = p.nights ? ' · ' + p.nights + (es ? ' noches' : ' nights') : '';
                                            return (
                                                <button key={p.id} type="button" role="radio" aria-checked={active} onClick={() => setPlan(p.id)}
                                                    className={'min-h-11 cursor-pointer rounded-md border px-2 py-1.5 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 ' + (active ? 'border-brand-500 bg-brand-500/10 text-fg' : 'border-fg/[0.1] bg-fg/[0.03] text-fg-2 hover:bg-fg/[0.06]')}>
                                                    <span className="block text-[12px] font-bold">{es ? p.es : p.label}</span>
                                                    <span className="block text-[11px] tabular-nums text-fg-muted">{price}{length}</span>
                                                </button>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            {activePlan ? (
                                <p className="rounded-md border border-fg/[0.08] bg-fg/[0.03] px-3 py-2 text-[12.5px] text-fg-3">
                                    {es
                                        ? quote.nights + ' noches por $' + quote.roomTotal + ' (≈ $' + quote.rate.toFixed(2) + ' por noche).'
                                        : quote.nights + ' nights for $' + quote.roomTotal + ' (about $' + quote.rate.toFixed(2) + ' a night).'}
                                    {quote.taxExempt && (es ? ' Sin impuesto hotelero (30+ noches).' : ' No hotel tax (30+ nights).')}
                                </p>
                            ) : (
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label htmlFor="ci-nights" className={LABEL}>{t.nights}</label>
                                    <input id="ci-nights" type="number" min="1" max="365" value={nights} onChange={(e) => setNights(e.target.value)} className={FIELD} />
                                </div>
                                <div>
                                    <label htmlFor="ci-rate" className={LABEL}>{t.rate}</label>
                                    <div className="relative">
                                        <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-fg-subtle">$</span>
                                        <input id="ci-rate" type="number" min="0" step="1" value={rate} onChange={(e) => setRate(e.target.value)} className={`${FIELD} pl-6`} />
                                    </div>
                                </div>
                            </div>
                            )}
                            <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                    <label htmlFor="ci-source" className={LABEL}>{t.source}</label>
                                    <select id="ci-source" value={source} onChange={(e) => setSource(e.target.value)} className={FIELD}>
                                        {SOURCES.map(key => <option key={key} value={key}>{SOURCE_LABELS[key]}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label htmlFor="ci-payment" className={LABEL}>{t.payment}</label>
                                    <select id="ci-payment" value={payment} onChange={(e) => setPayment(e.target.value)} className={FIELD}>
                                        {PAYMENT_METHODS.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
                                    </select>
                                </div>
                            </div>

                            <button
                                type="button"
                                aria-expanded={full}
                                aria-controls="ci-full"
                                onClick={() => setFull(v => !v)}
                                className="flex min-h-11 w-full cursor-pointer items-center justify-between rounded-md border border-fg/[0.1] bg-fg/[0.03] px-3 py-2 text-left transition hover:bg-fg/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60"
                            >
                                <span>
                                    <span className="block text-[13px] font-bold text-fg">{t.full}</span>
                                    <span className="block text-[11px] text-fg-muted">{t.fullHint}</span>
                                </span>
                                <i className={`fa-solid fa-chevron-down text-xs text-fg-muted transition ${full ? 'rotate-180' : ''}`} aria-hidden="true"></i>
                            </button>

                            {full && (
                                <div id="ci-full" className="space-y-3 rounded-md border border-fg/[0.07] p-3">
                                    <div className="grid gap-3 sm:grid-cols-2">
                                        <div>
                                            <label htmlFor="ci-idtype" className={LABEL}>{t.idType}</label>
                                            <select id="ci-idtype" value={idType} onChange={(e) => setIdType(e.target.value)} className={FIELD}>
                                                {ID_TYPES.map(type => <option key={type.id} value={type.id}>{type.label}</option>)}
                                            </select>
                                        </div>
                                        <div>
                                            <label htmlFor="ci-idlast4" className={LABEL}>{t.idLast4}</label>
                                            <input
                                                id="ci-idlast4" type="text" inputMode="text" maxLength={4} autoComplete="off"
                                                value={idLast4} onChange={(e) => setIdLast4(idLastFour(e.target.value))}
                                                aria-describedby="ci-idlast4-hint" className={`${FIELD} font-mono tracking-[0.3em]`}
                                            />
                                        </div>
                                    </div>
                                    <p id="ci-idlast4-hint" className="text-[11px] text-fg-muted">{t.idLast4Hint}</p>
                                    <label className={CHECK}><input type="checkbox" checked={idMatches} onChange={(e) => setIdMatches(e.target.checked)} className="h-4 w-4 accent-emerald-500" />{t.idMatches}</label>
                                    <label className={CHECK}><input type="checkbox" checked={ageConfirmed} onChange={(e) => setAgeConfirmed(e.target.checked)} className="h-4 w-4 accent-emerald-500" />{t.age}</label>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label htmlFor="ci-deposit" className={LABEL}>{t.deposit}</label>
                                            <div className="relative">
                                                <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm text-fg-subtle">$</span>
                                                <input id="ci-deposit" type="number" min="0" step="5" value={deposit} onChange={(e) => setDeposit(e.target.value)} className={`${FIELD} pl-6`} />
                                            </div>
                                        </div>
                                        <div>
                                            <label htmlFor="ci-keys" className={LABEL}>{t.keycards}</label>
                                            <input id="ci-keys" type="number" min="0" max="4" value={keycards} onChange={(e) => setKeycards(e.target.value)} className={FIELD} />
                                        </div>
                                    </div>
                                    {Number(deposit) > 0 && (
                                        <label className={CHECK}><input type="checkbox" checked={depositHeld} onChange={(e) => setDepositHeld(e.target.checked)} className="h-4 w-4 accent-emerald-500" />{t.depositHeld}</label>
                                    )}
                                    <label className={CHECK}><input type="checkbox" checked={rulesAcknowledged} onChange={(e) => setRulesAcknowledged(e.target.checked)} className="h-4 w-4 accent-emerald-500" />{t.rules}</label>
                                </div>
                            )}
                        </div>

                        <aside className="space-y-3 rounded-lg border border-fg/[0.08] bg-shell-900/60 p-4 md:self-start" aria-label={t.summary}>
                            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{t.summary}</p>
                            <dl className="space-y-1.5 text-[13px]">
                                <div className="flex justify-between gap-2"><dt className="text-fg-muted">{t.checkOut}</dt><dd className="font-semibold text-fg">{checkOutDate(quote.nights)} · {PROPERTY.checkOut}</dd></div>
                                <div className="flex justify-between gap-2"><dt className="text-fg-muted">{t.room} ({quote.planLabel ? quote.planLabel + ', ' + quote.nights + (es ? ' noches' : ' nights') : quote.nights + ' × ' + money(quote.rate)})</dt><dd className="tabular-nums text-fg">{money(quote.roomTotal)}</dd></div>
                                <div className="flex justify-between gap-2"><dt className="text-fg-muted">{quote.taxExempt ? t.taxExempt : t.tax}</dt><dd className="tabular-nums text-fg">{money(quote.tax)}</dd></div>
                                <div className="flex justify-between gap-2 border-t border-fg/[0.08] pt-1.5 font-bold"><dt className="text-fg">{t.total}</dt><dd className="tabular-nums text-fg">{money(quote.total)}</dd></div>
                                <div className="flex justify-between gap-2"><dt className="text-fg-muted">{t.due}</dt><dd className="tabular-nums font-semibold text-emerald-300">{money(quote.dueAtDesk)}</dd></div>
                                {quote.deposit > 0 && (
                                    <div className="flex justify-between gap-2"><dt className="text-fg-muted">{t.hold}</dt><dd className="tabular-nums text-fg">{money(quote.deposit)}</dd></div>
                                )}
                            </dl>
                            <ul className="space-y-1.5 border-t border-fg/[0.08] pt-3" aria-label="Checklist">
                                {checklist.items.map(item => (
                                    <li key={item.id} className={`flex items-start gap-2 text-[12px] ${item.ok ? 'text-emerald-300' : 'text-fg-muted'}`}>
                                        <i className={`fa-solid ${item.ok ? 'fa-circle-check' : 'fa-circle'} mt-0.5 text-[11px]`} aria-hidden="true"></i>
                                        <span>{item.label}<span className="sr-only">{item.ok ? ' — done' : ' — not done'}</span></span>
                                    </li>
                                ))}
                            </ul>
                            {error && <p role="alert" className="rounded-md border border-rose-500/30 bg-rose-500/10 p-2.5 text-xs text-rose-200">{error}</p>}
                            <button
                                type="submit"
                                disabled={!checklist.ready}
                                className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 disabled:cursor-not-allowed disabled:bg-fg/[0.08] disabled:text-fg-muted"
                            >
                                <i className="fa-solid fa-key" aria-hidden="true"></i>
                                {checklist.ready ? t.submit : t.notReady}
                            </button>
                            <button type="button" onClick={onClose} className="min-h-11 w-full cursor-pointer rounded-md px-3 py-2 text-[13px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg">{t.cancel}</button>
                        </aside>
                    </form>
                )}
            </div>
        </div>
    );
}
