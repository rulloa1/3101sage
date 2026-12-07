import React, { useState, useEffect } from 'react';
import { getStatusConfig } from '../constants/i18n';
import { buildHandymanMessage, buildHandymanSmsUrl, buildHandymanWhatsAppUrl, normalizeHandymanNumber } from '../services/handymanService';

const CHIP = 'cursor-pointer rounded-md border px-2 py-0.5 text-[11px] font-semibold transition';
const HANDYMAN_NUMBER_KEY = 'sage_handyman_whatsapp';
const DEFAULT_HANDYMAN_NUMBER = '13465691361';
const PREVIOUS_HANDYMAN_NUMBER = '18323056583';

function readHandymanNumber() {
    try {
        const number = localStorage.getItem(HANDYMAN_NUMBER_KEY) || '';
        if (number === PREVIOUS_HANDYMAN_NUMBER) {
            localStorage.removeItem(HANDYMAN_NUMBER_KEY);
            return DEFAULT_HANDYMAN_NUMBER;
        }
        return /^[1-9]\d{6,14}$/.test(number) ? number : DEFAULT_HANDYMAN_NUMBER;
    } catch {
        return DEFAULT_HANDYMAN_NUMBER;
    }
}

export default function EditRoomModal({
    isOpen,
    roomId,
    room,
    onClose,
    onSave,
    onMoveGuest,
    currentLang
}) {
    const [pendingStatus, setPendingStatus] = useState('dirty');
    const [notes, setNotes] = useState('');
    const [guestName, setGuestName] = useState('');
    const [handymanNumber, setHandymanNumber] = useState(readHandymanNumber);
    const [numberInput, setNumberInput] = useState('');
    const [editingNumber, setEditingNumber] = useState(false);
    const [numberError, setNumberError] = useState('');

    useEffect(() => {
        if (!isOpen) return;
        const savedNumber = readHandymanNumber();
        setHandymanNumber(savedNumber);
        setNumberInput(savedNumber ? `+${savedNumber}` : '');
        setEditingNumber(!savedNumber);
        setNumberError('');
    }, [isOpen]);

    useEffect(() => {
        if (room) {
            setPendingStatus(room.status);
            setNotes(room.notes || '');
            setGuestName(room.guestName || '');
        }
    }, [room, roomId]);

    if (!isOpen || !room) return null;

    const statuses = ['dirty', 'cleaning', 'clean', 'occupied', 'dnd', 'maintenance'];

    const appendNoteChip = (text) => {
        setNotes((prev) => (prev && prev.trim() ? `${prev.trim()}, ${text}` : text));
    };

    const handleSave = () => {
        onSave(room.id, pendingStatus, notes, null, guestName);
        onClose();
    };

    const spanish = currentLang === 'es';

    const saveHandymanNumber = () => {
        const digits = normalizeHandymanNumber(numberInput);
        if (!digits) {
            setNumberError(spanish ? 'Incluye + y el código de país.' : 'Include + and the country code.');
            return;
        }
        try {
            localStorage.setItem(HANDYMAN_NUMBER_KEY, digits);
        } catch {
            setNumberError(spanish ? 'Este navegador no pudo guardar el número.' : 'This browser could not save the number.');
            return;
        }
        setHandymanNumber(digits);
        setNumberInput(`+${digits}`);
        setEditingNumber(false);
        setNumberError('');
    };

    const dispatchHandyman = (event, channel) => {
        // Modified clicks should retain normal link behavior without changing room status.
        if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        onSave(room.id, 'maintenance', notes, channel, '');
        // Keep the link mounted while the browser completes its default navigation.
    };

    return (
        <div 
            role="dialog" 
            aria-modal="true" 
            aria-labelledby="edit-room-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className="animate-scaleIn max-h-[90vh] w-full max-w-md space-y-4 overflow-y-auto rounded-xl border border-fg/[0.08] bg-shell-850 p-6 shadow-rail">
                <div className="flex justify-between items-center gap-3 border-b border-fg/[0.07] pb-3">
                    <div>
                        <h3 id="edit-room-title" className="font-display text-[21px] leading-tight text-fg">
                            Room {room.id} <span className="text-slate-600">·</span> {room.type}
                        </h3>
                        <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-fg-subtle">
                            Floor {room.floor} • Current: {room.status.toUpperCase()}
                        </p>
                    </div>
                    <button 
                        type="button"
                        onClick={onClose} 
                        aria-label="Close room editor"
                        className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-fg/[0.07] hover:text-fg"
                    >
                        <i className="fa-solid fa-xmark"></i>
                    </button>
                </div>

                {/* Status Selection Buttons */}
                <div>
                    <label className="mb-2 block text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted">
                        Change Status
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                        {statuses.map((s) => {
                            const cfg = getStatusConfig(s, currentLang);
                            const isActive = pendingStatus === s;
                            return (
                                <button
                                    key={s}
                                    type="button"
                                    onClick={() => setPendingStatus(s)}
                                    aria-pressed={isActive}
                                    className={`cursor-pointer p-2.5 rounded-lg text-xs font-bold border flex items-center justify-center space-x-2 transition ${
                                        isActive 
                                            ? `${cfg.bg} text-white border-transparent shadow` 
                                            : 'border-fg/[0.08] bg-fg/[0.04] text-fg-3 hover:bg-fg/[0.07]'
                                    }`}
                                >
                                    <i className={`fa-solid ${cfg.icon}`}></i>
                                    <span>{cfg.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>

                {/* Guest name — only an occupied suite holds one */}
                {pendingStatus === 'occupied' && (
                    <div>
                        <label htmlFor="room-guest" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                            {spanish ? 'Huésped en la habitación' : 'Guest in this suite'}
                        </label>
                        <input
                            id="room-guest"
                            type="text"
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            maxLength={80}
                            autoComplete="off"
                            placeholder={spanish ? 'Nombre del huésped' : 'e.g. Ana Ruiz'}
                            className="w-full rounded-md border border-fg/[0.1] bg-fg/[0.04] p-2.5 text-xs font-medium text-fg-2 placeholder:text-fg-subtle outline-none transition focus:border-brand-500/50 focus:bg-fg/[0.06] focus:ring-2 focus:ring-brand-500/20"
                        />
                        <p className="mt-1 text-[10px] leading-relaxed text-fg-subtle">
                            {spanish
                                ? 'Se muestra en la tarjeta de la suite en recepción y se borra al hacer el check-out.'
                                : 'Shown on the suite card at the front desk; cleared when the suite is checked out.'}
                        </p>
                    </div>
                )}

                {/* Room Notes Input & Chips */}
                <div>
                    <label htmlFor="room-notes" className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-400">
                        {spanish ? 'Notas / problema' : 'Room notes / issue'}
                    </label>
                    <input
                        id="room-notes"
                        type="text"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="e.g. Extra towels, AC check..."
                        className="w-full rounded-md border border-fg/[0.1] bg-fg/[0.04] p-2.5 text-xs font-medium text-fg-2 placeholder:text-fg-subtle outline-none transition focus:border-brand-500/50 focus:bg-fg/[0.06] focus:ring-2 focus:ring-brand-500/20"
                    />
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => appendNoteChip('Late Checkout 1PM')} className={`${CHIP} border-fg/10 bg-fg/[0.05] text-fg-3 hover:bg-fg/[0.1]`}>+ Late Checkout</button>
                        <button type="button" onClick={() => appendNoteChip('Extra Towels Needed')} className={`${CHIP} border-fg/10 bg-fg/[0.05] text-fg-3 hover:bg-fg/[0.1]`}>+ Towels</button>
                        <button type="button" onClick={() => appendNoteChip('Check AC Unit')} className={`${CHIP} border-rose-400/30 bg-rose-500/10 text-rose-200 hover:bg-rose-500/20`}>+ AC Issue</button>
                        <button type="button" onClick={() => appendNoteChip('VIP Arrival')} className={`${CHIP} border-amber-400/30 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20`}>+ VIP</button>
                        <button type="button" onClick={() => appendNoteChip('DND on Door')} className={`${CHIP} border-purple-400/30 bg-purple-500/10 text-purple-200 hover:bg-purple-500/20`}>+ DND</button>
                    </div>
                </div>

                {/* 1-Tap Handyman Maintenance Dispatch */}
                <div className="space-y-3 rounded-lg border border-white/[0.1] bg-shell-900/50 p-3">
                    <div className="flex items-center justify-between gap-3 text-xs">
                        <span className="flex items-center gap-2 font-bold text-slate-100">
                            <i className="fa-solid fa-screwdriver-wrench text-slate-400" aria-hidden="true"></i>
                            <span>{spanish ? 'Avisar a mantenimiento' : 'Contact handyman'}</span>
                        </span>
                        {handymanNumber && !editingNumber && (
                            <button type="button" onClick={() => setEditingNumber(true)} className="text-slate-300 underline underline-offset-2 hover:text-white">
                                {spanish ? 'Cambiar número' : 'Change number'}
                            </button>
                        )}
                    </div>
                    {editingNumber && (
                        <div className="space-y-1.5">
                            <label htmlFor="handyman-whatsapp-number" className="text-xs text-fg-2">
                                {spanish ? 'Número de WhatsApp (se guarda en este navegador)' : 'WhatsApp number (saved in this browser)'}
                            </label>
                            <div className="flex gap-2">
                                <input id="handyman-whatsapp-number" type="tel" placeholder="+1 555 123 4567" value={numberInput}
                                    onChange={(event) => setNumberInput(event.target.value)}
                                    className="min-w-0 flex-1 rounded-md border border-fg/20 bg-shell-900 px-2 py-2 text-sm text-fg" />
                                <button type="button" onClick={saveHandymanNumber} className="rounded-md bg-shell-700 px-3 py-2 text-xs font-bold text-fg">
                                    {spanish ? 'Guardar número' : 'Save number'}
                                </button>
                            </div>
                            {numberError && <p role="alert" className="text-xs text-rose-200">{numberError}</p>}
                            {handymanNumber && <button type="button" onClick={() => { setNumberInput(`+${handymanNumber}`); setEditingNumber(false); setNumberError(''); }} className="text-xs text-slate-300 underline underline-offset-2 hover:text-white">{spanish ? 'Cancelar cambio' : 'Cancel change'}</button>}
                        </div>
                    )}
                    {handymanNumber && !editingNumber && (
                        <p className="text-xs text-slate-300">{spanish ? 'Destinatario' : 'Recipient'}: <strong className="tabular-nums text-slate-100">+{handymanNumber}</strong> <span className="text-slate-500">· {spanish ? 'Guardado en este navegador' : 'Saved in this browser'}</span></p>
                    )}
                    <details className="rounded-md border border-white/[0.08] bg-white/[0.03] px-3 py-2">
                        <summary className="cursor-pointer text-xs font-semibold text-slate-200">{spanish ? 'Vista previa del mensaje' : 'Preview message'}</summary>
                        <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-relaxed text-slate-300">{buildHandymanMessage(room, notes)}</p>
                    </details>
                    <p className="text-xs leading-relaxed text-slate-400">
                        {spanish ? 'Al abrir, la habitación pasa a mantenimiento. Revisa el mensaje y pulsa Enviar en WhatsApp o SMS.' : 'Opening either app marks the room Maintenance. Review the message and press Send in WhatsApp or SMS.'}
                    </p>
                    <p className="text-xs text-fg-3">
                        {spanish ? 'Verifica el número. Se marcará la habitación en mantenimiento; revisa el mensaje y pulsa Enviar en WhatsApp o SMS.' : 'Check the number. The room will be marked Maintenance; review the message and press Send in WhatsApp or SMS.'}
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                        {handymanNumber && !editingNumber ? (
                            <a
                                href={buildHandymanWhatsAppUrl(handymanNumber, room, notes)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(event) => dispatchHandyman(event, 'whatsapp')}
                                className="flex items-center justify-center gap-1.5 rounded-md bg-emerald-600 px-2.5 py-2 text-xs font-bold text-white transition hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                            >
                                <i className="fa-brands fa-whatsapp text-sm" aria-hidden="true"></i> <span>{spanish ? 'Abrir WhatsApp' : 'Open WhatsApp'}</span>
                            </a>
                        ) : (
                            <button type="button" disabled className="rounded-md bg-emerald-600 px-2.5 py-2 text-xs font-bold text-white opacity-50">
                                {spanish ? 'Abrir WhatsApp' : 'Open WhatsApp'}
                            </button>
                        )}
                        {handymanNumber && !editingNumber ? (
                            <a href={buildHandymanSmsUrl(handymanNumber, room, notes)} onClick={(event) => dispatchHandyman(event, 'sms')}
                                className="flex items-center justify-center gap-1.5 rounded-md border border-white/[0.12] bg-white/[0.06] px-2.5 py-2 text-xs font-bold text-slate-200 transition hover:bg-white/[0.1] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-300">
                                <i className="fa-solid fa-comment-sms text-[11px] text-slate-400" aria-hidden="true"></i> <span>{spanish ? 'Abrir SMS' : 'Open SMS'}</span>
                            </a>
                        ) : (
                            <button type="button" disabled className="rounded-md border border-white/[0.12] bg-white/[0.06] px-2.5 py-2 text-xs font-bold text-slate-200 opacity-50">{spanish ? 'Abrir SMS' : 'Open SMS'}</button>
                        )}
                    </div>
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-fg/[0.07]">
                    {onMoveGuest && room.status === 'occupied' && (
                        <button
                            type="button"
                            onClick={() => onMoveGuest(room.id)}
                            className="mr-auto flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border border-fg/[0.12] bg-fg/[0.05] px-3 py-2 text-[11px] font-semibold text-fg-2 transition hover:bg-fg/[0.09]"
                        >
                            <i className="fa-solid fa-right-left" aria-hidden="true"></i>
                            {spanish ? 'Mover huésped' : 'Move guest'}
                        </button>
                    )}
                    <button 
                        type="button" 
                        onClick={onClose} 
                        className="cursor-pointer rounded-md px-3.5 py-2 text-[11px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg"
                    >
                        Cancel
                    </button>
                    <button 
                        type="button" 
                        onClick={handleSave} 
                        className="cursor-pointer rounded-md bg-brand-600 px-4 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-brand-500 active:scale-95"
                    >
                        Save Changes
                    </button>
                </div>
            </div>
        </div>
    );
}
