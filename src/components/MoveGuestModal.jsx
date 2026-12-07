import React, { useEffect, useMemo, useState } from 'react';
import { TRANSFER_REASONS, validateTransfer } from '../services/transferService';
import { propertyOf, PROPERTIES } from '../constants/properties';
import { folioTotals, getFolio } from '../services/folioService';

const FIELD = 'min-h-11 w-full rounded-lg border border-fg/15 bg-fg/[0.035] px-3 py-2 text-sm text-fg focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500';
const LABEL = 'mb-1 block text-[11px] font-semibold uppercase tracking-[0.12em] text-fg-muted';

function sideName(id, spanish) {
    const p = PROPERTIES.find(x => x.id === id);
    return p ? (spanish ? p.label.es : p.label.en) : '';
}

// Moves a checked-in guest to a clean room on either property. The move is
// kept in 3101's own records (reservation history and both folios).
export default function MoveGuestModal({ isOpen, fromRoom, rooms, ledger, guestName, currentLang, onClose, onMove }) {
    const spanish = currentLang === 'es';
    const [toId, setToId] = useState('');
    const [reason, setReason] = useState('');
    const [note, setNote] = useState('');
    const [error, setError] = useState('');

    useEffect(() => {
        if (isOpen) { setToId(''); setReason(''); setNote(''); setError(''); }
    }, [isOpen, fromRoom?.id]);

    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (e) => { if (e.key === 'Escape') onClose(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    const targets = useMemo(() => {
        const ready = (rooms || []).filter(r => r.status === 'clean' && r.id !== fromRoom?.id);
        return PROPERTIES.map(p => ({ ...p, rooms: ready.filter(r => propertyOf(r) === p.id) })).filter(g => g.rooms.length);
    }, [rooms, fromRoom]);

    if (!isOpen || !fromRoom) return null;

    const balance = folioTotals(getFolio(ledger, fromRoom.id)).balance;
    const target = (rooms || []).find(r => r.id === Number(toId));
    const crossing = target && propertyOf(target) !== propertyOf(fromRoom);
    const toSage = crossing && propertyOf(fromRoom) === 'oyo';
    const problem = validateTransfer({ rooms, fromId: fromRoom.id, toId, reason });

    const submit = (e) => {
        e.preventDefault();
        if (problem) { setError(problem); return; }
        const result = onMove({ fromId: fromRoom.id, toId: Number(toId), reason, note });
        if (result?.error) setError(result.error);
    };

    return (
        <div role="dialog" aria-modal="true" aria-labelledby="move-guest-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
            <form onSubmit={submit} className="animate-scaleIn max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl border border-fg/[0.08] bg-shell-850 p-6 shadow-rail">
                <div className="flex items-start justify-between gap-3 border-b border-fg/[0.07] pb-3">
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">{sideName(propertyOf(fromRoom), spanish)}</p>
                        <h3 id="move-guest-title" className="mt-1 font-display text-[21px] leading-none text-fg">
                            {spanish ? `Mover huésped de la ${fromRoom.id}` : `Move guest from room ${fromRoom.id}`}
                        </h3>
                        {guestName && <p className="mt-1.5 text-[12px] text-fg-muted">{guestName}</p>}
                    </div>
                    <button type="button" onClick={onClose} aria-label={spanish ? 'Cerrar' : 'Close'}
                        className="flex h-10 w-10 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted hover:bg-fg/[0.07] hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30">
                        <i className="fa-solid fa-xmark" aria-hidden="true"></i>
                    </button>
                </div>

                <div>
                    <label htmlFor="mv-to" className={LABEL}>{spanish ? 'Nueva habitación (lista y limpia)' : 'New room (clean and ready)'}</label>
                    <select id="mv-to" value={toId} onChange={(e) => { setToId(e.target.value); setError(''); }} className={FIELD}>
                        <option value="">{targets.length ? (spanish ? 'Elegir habitación…' : 'Choose a room…') : (spanish ? 'No hay habitaciones listas' : 'No clean rooms available')}</option>
                        {targets.map(group => (
                            <optgroup key={group.id} label={spanish ? group.label.es : group.label.en}>
                                {group.rooms.map(r => <option key={r.id} value={r.id}>{r.id} · {r.type}</option>)}
                            </optgroup>
                        ))}
                    </select>
                    {crossing && (
                        <p className="mt-1.5 text-[11.5px] text-brass-200">
                            {spanish
                                ? `Cambia de ${sideName(propertyOf(fromRoom), true)} a ${sideName(propertyOf(target), true)}.`
                                : `Moves from ${sideName(propertyOf(fromRoom), false)} to ${sideName(propertyOf(target), false)}.`}
                            {toSage && (spanish
                                ? ' Se registra en el lado Sage Rd. La habitación OYO conserva las noches ya cobradas y solo indica que el huésped salió.'
                                : ' Recorded on the Sage Rd side. The OYO room keeps the nights already charged and only shows that the guest moved out.')}
                        </p>
                    )}
                </div>

                <div>
                    <label htmlFor="mv-reason" className={LABEL}>{spanish ? 'Motivo' : 'Reason'}</label>
                    <select id="mv-reason" value={reason} onChange={(e) => { setReason(e.target.value); setError(''); }} className={FIELD}>
                        <option value="">{spanish ? 'Elegir motivo…' : 'Choose a reason…'}</option>
                        {TRANSFER_REASONS.map(r => <option key={r.id} value={r.id}>{spanish ? r.es : r.en}</option>)}
                    </select>
                </div>

                <div>
                    <label htmlFor="mv-note" className={LABEL}>{spanish ? 'Nota interna (opcional)' : 'Internal note (optional)'}</label>
                    <input id="mv-note" type="text" maxLength={160} value={note} onChange={(e) => setNote(e.target.value)} className={FIELD} />
                </div>

                <p className="rounded-md border border-fg/[0.1] bg-fg/[0.04] p-3 text-[11.5px] leading-relaxed text-fg-3">
                    {balance !== 0
                        ? (spanish
                            ? `El saldo pendiente de $${balance.toFixed(2)} pasa a la nueva habitación. El efectivo ya cobrado se queda en su sobre.`
                            : `The open balance of $${balance.toFixed(2)} moves to the new room. Cash already taken stays in its envelope.`)
                        : (spanish ? 'No hay saldo pendiente que mover.' : 'No open balance to move.')}
                    {' '}
                    {spanish
                        ? `La habitación ${fromRoom.id} queda sucia para limpieza. El cambio queda en el historial de la reserva.`
                        : `Room ${fromRoom.id} is set dirty for housekeeping. The move is kept on the reservation's history.`}
                </p>

                {error && <p role="alert" className="text-[12px] font-semibold text-rose-300">{error}</p>}

                <div className="flex justify-end gap-2 border-t border-fg/[0.07] pt-3">
                    <button type="button" onClick={onClose} className="min-h-10 cursor-pointer rounded-md px-3.5 py-2 text-[12px] font-semibold text-fg-muted hover:bg-fg/[0.06] hover:text-fg">
                        {spanish ? 'Cancelar' : 'Cancel'}
                    </button>
                    <button type="submit" disabled={Boolean(problem)}
                        className="min-h-10 cursor-pointer rounded-md bg-brand-600 px-4 py-2 text-[12px] font-bold text-white transition hover:bg-brand-500 disabled:cursor-not-allowed disabled:opacity-50">
                        {spanish ? 'Mover huésped' : 'Move guest'}
                    </button>
                </div>
            </form>
        </div>
    );
}
