import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { PROPERTY } from '../constants/brand';
import { ID_TYPES, PAYMENT_METHODS, SAGE_STAY_PLANS } from '../services/checkInService';
import { folioTotals, getFolio, ledgerTotals } from '../services/folioService';
import { askCopilot, buildOpsSnapshot } from '../services/copilotService';
import {
    answerFaq,
    arrivalsToday,
    buildNightAudit,
    departuresToday,
    emptyRegistration,
    fillRegistrationStep,
    houseRulesScript,
    nextRegistrationStep,
    nightAuditHtml,
    nightAuditText,
    parseDeskCommand,
    parseStay,
    pickReadySuite,
    promptFor,
    registrationCardHtml,
    registrationSummary
} from '../services/deskAssistantService';
import { canSpeak, listenOnce, listeningMode, speak, stopSpeaking } from '../services/speechService';

const FIELD = 'w-full min-h-10 rounded-md border border-fg/[0.1] bg-fg/[0.04] px-2.5 py-1.5 text-sm font-medium text-fg-2 placeholder:text-fg-subtle outline-none transition focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/20 [&_option]:bg-shell-850 [&_option]:text-fg-2';
const LABEL = 'mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted';
const CHIP = 'inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-fg/10 bg-fg/[0.03] px-3.5 py-2 text-[13px] font-semibold text-fg-2 transition hover:border-brand-500/40 hover:bg-fg/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70';
const PRIMARY = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-50';
const SECONDARY = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-md border border-fg/15 px-3.5 py-2 text-[13px] font-semibold text-fg-2 transition hover:bg-fg/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70 disabled:cursor-not-allowed disabled:opacity-50';

const T = {
    en: {
        eyebrow: 'Behind the counter',
        title: 'Desk Assistant',
        intro: 'Talk or type. It registers guests step by step, fills the registration card, logs requests, answers the questions guests ask all day and writes the night audit. Nothing changes until you tap to confirm.',
        jobs: 'What it takes off the desk',
        register: 'Register a guest',
        audit: 'Night audit',
        arrivals: "Today's arrivals",
        departures: "Today's check-outs",
        ready: 'Ready suites',
        rules: 'Read rules to guest',
        talk: 'Talk',
        listening: 'Listening… tap to stop',
        placeholder: 'Say or type: "check in Maria for 3 nights", "suite 12 needs towels", "what time is check-out"…',
        send: 'Send',
        speakReplies: 'Speak replies',
        handsFree: 'Listen after each question',
        voiceBrowser: 'Voice: built into this browser (free)',
        voiceWorker: 'Voice: Workers AI on the property Worker',
        voiceProvider: 'Voice: connected service',
        voiceNone: 'This browser cannot listen. Type here, or use Chrome, Edge or Safari for voice.',
        card: 'Registration card',
        guest: 'Guest name',
        phone: 'Phone',
        stay: 'Nights or plan',
        idType: 'ID type',
        idLast4: 'Last 4 of ID',
        idLast4Hint: 'Only the last 4 are kept.',
        idChecked: 'Photo matches, guest is 21+',
        plate: 'Plate',
        vehicle: 'Car',
        noCar: 'No car',
        payment: 'Payment',
        suite: 'Suite',
        rate: 'Nightly rate',
        rulesDone: 'Check-out time and house rules explained',
        roomTotal: 'Room',
        tax: 'Hotel tax 17%',
        taxExempt: 'Hotel tax (30+ nights, exempt)',
        total: 'Total',
        due: 'Due at desk',
        printCard: 'Print registration card',
        checkIn: 'Check in & hand keys',
        keycard: 'Print keycard slip',
        cancel: 'Cancel',
        notReady: 'Still needed',
        auditTitle: 'Night audit',
        printAudit: 'Print night audit',
        copyAudit: 'Copy handover note',
        readAudit: 'Read aloud',
        copied: 'Copied',
        cardNever: 'Cards are run on the terminal. The assistant never takes card numbers.',
        enterKey: 'Enter staff key',
        sample: 'Sample board: nothing is saved until the real room list is imported.'
    },
    es: {
        eyebrow: 'Detrás del mostrador',
        title: 'Asistente de recepción',
        intro: 'Hable o escriba. Registra huéspedes paso a paso, llena la tarjeta de registro, anota solicitudes, contesta las preguntas de siempre y escribe la auditoría nocturna. Nada cambia hasta que usted confirme.',
        jobs: 'Lo que quita del mostrador',
        register: 'Registrar huésped',
        audit: 'Auditoría nocturna',
        arrivals: 'Llegadas de hoy',
        departures: 'Salidas de hoy',
        ready: 'Suites listas',
        rules: 'Leer reglas al huésped',
        talk: 'Hablar',
        listening: 'Escuchando… toque para parar',
        placeholder: 'Diga o escriba: "registrar a María 3 noches", "habitación 12 necesita toallas", "a qué hora es la salida"…',
        send: 'Enviar',
        speakReplies: 'Leer respuestas',
        handsFree: 'Escuchar después de cada pregunta',
        voiceBrowser: 'Voz: incluida en este navegador (gratis)',
        voiceWorker: 'Voz: Workers AI en el Worker de la propiedad',
        voiceProvider: 'Voz: servicio conectado',
        voiceNone: 'Este navegador no escucha. Escriba aquí, o use Chrome, Edge o Safari para voz.',
        card: 'Tarjeta de registro',
        guest: 'Nombre',
        phone: 'Teléfono',
        stay: 'Noches o plan',
        idType: 'Tipo de ID',
        idLast4: 'Últimos 4 del ID',
        idLast4Hint: 'Solo se guardan los últimos 4.',
        idChecked: 'La foto coincide, tiene 21+',
        plate: 'Placa',
        vehicle: 'Carro',
        noCar: 'Sin carro',
        payment: 'Pago',
        suite: 'Suite',
        rate: 'Tarifa por noche',
        rulesDone: 'Se explicó la salida y las reglas',
        roomTotal: 'Habitación',
        tax: 'Impuesto 17%',
        taxExempt: 'Impuesto (30+ noches, exento)',
        total: 'Total',
        due: 'A cobrar',
        printCard: 'Imprimir tarjeta de registro',
        checkIn: 'Registrar y entregar llaves',
        keycard: 'Imprimir tarjeta de llave',
        cancel: 'Cancelar',
        notReady: 'Falta',
        auditTitle: 'Auditoría nocturna',
        printAudit: 'Imprimir auditoría',
        copyAudit: 'Copiar nota de entrega',
        readAudit: 'Leer en voz alta',
        copied: 'Copiado',
        cardNever: 'Las tarjetas se pasan en la terminal. El asistente nunca toma números de tarjeta.',
        enterKey: 'Ingresar clave',
        sample: 'Tablero de muestra: nada se guarda hasta importar la lista real.'
    }
};

const HELP = {
    en: 'I can register a guest ("check in Maria Lopez for 3 nights"), log a request ("suite 12 needs towels"), open a repair ("room 14 AC not working"), mark a room ("room 9 is dirty"), list arrivals, check-outs and ready suites, answer guest questions (check-out, Wi-Fi, rates, tax) and do the night audit.',
    es: 'Puedo registrar un huésped ("registrar a María López 3 noches"), anotar solicitudes ("habitación 12 necesita toallas"), abrir una reparación ("cuarto 14 el aire no funciona"), cambiar un estado ("cuarto 9 está sucio"), dar llegadas, salidas y suites listas, contestar preguntas (salida, Wi-Fi, tarifas, impuesto) y hacer la auditoría nocturna.'
};

/** Prints a paper (registration card, night audit) from a hidden frame. */
function printHtml(html) {
    if (typeof document === 'undefined') return;
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0;';
    document.body.appendChild(frame);
    const doc = frame.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
        try {
            frame.contentWindow.focus();
            frame.contentWindow.print();
        } finally {
            setTimeout(() => frame.remove(), 1000);
        }
    }, 150);
}

export default function DeskAssistantView({
    rooms = [],
    reservations = [],
    guestRequests = [],
    tickets = [],
    ledger,
    isSample = false,
    currentLang = 'en',
    onCheckIn,
    onOpenQc,
    onChangeStatus,
    onLogRequest,
    onOpenRepair,
    onOpenKeycardSleeve,
    onOpenStaffKey,
    showToast
}) {
    const lang = currentLang === 'es' ? 'es' : 'en';
    const t = T[lang];
    const [messages, setMessages] = useState(() => [{ from: 'assistant', text: HELP[lang] }]);
    const [input, setInput] = useState('');
    const [mode, setMode] = useState(null);
    const [draft, setDraft] = useState(emptyRegistration);
    const [audit, setAudit] = useState(null);
    const [busy, setBusy] = useState(false);
    const [listening, setListening] = useState(false);
    const [speakReplies, setSpeakReplies] = useState(() => canSpeak());
    const [handsFree, setHandsFree] = useState(false);
    const [checkInError, setCheckInError] = useState('');
    const [lastCheckedIn, setLastCheckedIn] = useState(null);
    const listRef = useRef(null);
    const stopRef = useRef(null);
    const draftRef = useRef(draft);
    draftRef.current = draft;
    const modeRef = useRef(mode);
    modeRef.current = mode;
    const voice = listeningMode();

    const suggested = useMemo(
        () => pickReadySuite(rooms, reservations, {}),
        [rooms, reservations]
    );
    const summary = useMemo(() => registrationSummary(draft, rooms), [draft, rooms]);
    const readySuites = useMemo(
        () => rooms.filter(room => room.status === 'clean').sort((a, b) => Number(a.id) - Number(b.id)),
        [rooms]
    );

    useEffect(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    }, [messages.length, busy]);

    useEffect(() => () => {
        if (stopRef.current) stopRef.current();
        stopSpeaking();
    }, []);

    const addMessage = useCallback((from, text, action = null) => {
        setMessages(prev => [...prev.slice(-60), { from, text, action }]);
    }, []);

    // Handles one thing heard or typed. Declared before `reply` uses it to
    // keep listening, so it lives in a ref.
    const handleRef = useRef(() => {});

    const listen = useCallback(() => {
        if (!voice || stopRef.current) return;
        stopSpeaking();
        const session = listenOnce({ lang });
        stopRef.current = session.stop;
        setListening(true);
        session.promise
            .then(text => { if (text) handleRef.current(text); })
            .catch(e => addMessage('assistant', e.message))
            .finally(() => {
                stopRef.current = null;
                setListening(false);
            });
    }, [voice, lang, addMessage]);

    const reply = useCallback((text, { action = null, listenAfter = false } = {}) => {
        addMessage('assistant', text, action);
        const done = speakReplies ? speak(text, { lang }) : Promise.resolve();
        if (listenAfter && handsFree && voice) done.then(() => { if (modeRef.current === 'register') listen(); });
    }, [addMessage, speakReplies, lang, handsFree, voice, listen]);

    const askNext = useCallback((current, prefix = '') => {
        const step = nextRegistrationStep(current);
        if (!step) {
            reply(`${prefix} ${lang === 'es' ? 'Todo listo. Revise la tarjeta e imprímala para la firma, luego toque Registrar.' : 'All set. Check the card, print it for the guest to sign, then tap Check in.'}`.trim());
            return;
        }
        let prompt = promptFor(step, lang, PROPERTY);
        if (step === 'suite') {
            const best = pickReadySuite(rooms, reservations, {});
            prompt = best
                ? `${lang === 'es' ? `Sugiero la suite ${best.id}.` : `I suggest suite ${best.id}.`} ${prompt}`
                : (lang === 'es' ? 'No hay suites listas. Termine una inspección primero.' : 'No suite is inspected and ready. Finish an inspection first.');
        }
        reply(`${prefix} ${prompt}`.trim(), { listenAfter: true });
    }, [reply, lang, rooms, reservations]);

    const startRegistration = useCallback((prefill = {}) => {
        const fresh = { ...emptyRegistration(), ...prefill };
        setDraft(fresh);
        setMode('register');
        setAudit(null);
        setCheckInError('');
        setLastCheckedIn(null);
        askNext(fresh, lang === 'es' ? 'Empecemos el registro.' : "Let's register the guest.");
    }, [askNext, lang]);

    const startAudit = useCallback(() => {
        const balances = rooms
            .map(room => ({ roomId: room.id, balance: folioTotals(getFolio(ledger || { folios: {} }, room.id)).balance }))
            .filter(b => b.balance > 0);
        const next = buildNightAudit({
            rooms,
            reservations,
            guestRequests,
            tickets,
            ledgerTotalsSummary: ledger ? ledgerTotals(ledger, rooms) : null,
            folioBalances: balances
        });
        setAudit(next);
        setMode('audit');
        const high = next.items.filter(i => i.severity === 'high').length;
        reply(next.items.length === 0
            ? (lang === 'es' ? 'Auditoría lista. Nada pendiente.' : 'Night audit done. Nothing open, clean handover.')
            : (lang === 'es'
                ? `Auditoría lista: ${next.items.length} cosas pendientes, ${high} urgentes. La primera: ${next.items[0].text}`
                : `Night audit done: ${next.items.length} things to act on, ${high} urgent. First: ${next.items[0].text}`));
    }, [rooms, reservations, guestRequests, tickets, ledger, reply, lang]);

    const askAi = useCallback(async (question) => {
        setBusy(true);
        try {
            const answer = await askCopilot({ role: 'desk', question, context: buildOpsSnapshot(rooms, reservations) });
            reply(answer);
        } catch (e) {
            const needsKey = e.code === 'needs_key';
            reply(lang === 'es'
                ? `No tengo una respuesta fija para eso. ${needsKey ? 'Las respuestas con IA necesitan la clave del personal.' : e.message}`
                : `I don't have a set answer for that. ${needsKey ? 'AI answers need the staff key on this device.' : e.message}`,
                needsKey && onOpenStaffKey ? { action: { label: t.enterKey, run: onOpenStaffKey } } : {});
        } finally {
            setBusy(false);
        }
    }, [rooms, reservations, reply, lang, onOpenStaffKey, t.enterKey]);

    const handle = useCallback((raw) => {
        const text = String(raw || '').trim();
        if (!text) return;
        addMessage('staff', text);
        const lower = text.toLowerCase();

        if (modeRef.current === 'register') {
            if (/^(cancel|stop|never ?mind|cancelar|parar)\b/.test(lower)) {
                setMode(null);
                setDraft(emptyRegistration());
                reply(lang === 'es' ? 'Registro cancelado. No se guardó nada.' : 'Registration cancelled. Nothing was saved.');
                return;
            }
            const step = nextRegistrationStep(draftRef.current);
            if (step) {
                const result = fillRegistrationStep(draftRef.current, step, text, { rooms, reservations, lang, suggestedRoomId: suggested && suggested.id });
                setDraft(result.draft);
                if (result.ok) askNext(result.draft, result.reply);
                else reply(result.reply, { listenAfter: true });
                return;
            }
        }

        const intent = parseDeskCommand(text);
        const es = lang === 'es';
        switch (intent.type) {
            case 'refused':
                reply(es ? 'Eso parecía un número de tarjeta. Lo borré. Pase las tarjetas en la terminal.' : 'That looked like a card number, so I dropped it. Run cards on the terminal.');
                return;
            case 'register': {
                const prefill = {};
                if (intent.guestName) prefill.guestName = intent.guestName;
                if (intent.stay) { prefill.nights = intent.stay.nights; prefill.plan = intent.stay.plan; }
                startRegistration(prefill);
                return;
            }
            case 'audit':
                startAudit();
                return;
            case 'status': {
                const room = rooms.find(r => Number(r.id) === intent.roomId);
                if (!room) { reply(es ? `No encuentro la suite ${intent.roomId}.` : `I can't find suite ${intent.roomId}.`); return; }
                if (intent.status === 'clean') {
                    reply(es ? `Abro la inspección de la suite ${room.id}. Márquela lista ahí.` : `Opening the inspection for suite ${room.id}. Mark it ready there.`);
                    if (onOpenQc) onOpenQc(room.id);
                    return;
                }
                reply(es ? `¿Marcar la suite ${room.id} como ${intent.status}?` : `Mark suite ${room.id} as ${intent.status}?`, {
                    action: { label: es ? 'Confirmar' : 'Confirm', run: () => onChangeStatus && onChangeStatus(room.id, intent.status) }
                });
                return;
            }
            case 'request': {
                const label = intent.label.charAt(0).toUpperCase() + intent.label.slice(1);
                reply(es ? `¿Anotar "${label}" para la suite ${intent.roomId}?` : `Log "${label}" for suite ${intent.roomId}?`, {
                    action: { label: es ? 'Anotar' : 'Log it', run: () => onLogRequest && onLogRequest(intent.roomId, label) }
                });
                return;
            }
            case 'repair': {
                const issue = intent.issue.charAt(0).toUpperCase() + intent.issue.slice(1);
                reply(es ? `¿Abrir reparación en la suite ${intent.roomId}: "${issue}"?` : `Open a repair ticket for suite ${intent.roomId}: "${issue}"?`, {
                    action: { label: es ? 'Abrir ticket' : 'Open ticket', run: () => onOpenRepair && onOpenRepair(intent.roomId, issue) }
                });
                return;
            }
            case 'arrivals': {
                const list = arrivalsToday(reservations);
                reply(list.length === 0
                    ? (es ? 'No hay llegadas reservadas hoy.' : 'No arrivals booked today.')
                    : `${es ? 'Llegadas hoy' : 'Arrivals today'}: ${list.map(r => `${r.guestName}${r.roomId ? ` (${r.roomId})` : ''}`).join(', ')}.`);
                return;
            }
            case 'departures': {
                const list = departuresToday(reservations, rooms);
                reply(list.length === 0
                    ? (es ? 'No hay salidas pendientes hoy.' : 'No check-outs due today.')
                    : `${es ? 'Salen hoy' : 'Due out'}: ${list.map(r => `${r.guestName} (${r.roomId})${r.late ? (es ? ' atrasado' : ' overdue') : ''}`).join(', ')}.`);
                return;
            }
            case 'ready': {
                const list = intent.bedType
                    ? readySuites.filter(r => String(r.type || '').toLowerCase().includes(intent.bedType))
                    : readySuites;
                reply(list.length === 0
                    ? (es ? 'No hay suites listas ahora.' : 'No suites are ready right now.')
                    : `${list.length} ${es ? 'listas' : 'ready'}: ${list.slice(0, 12).map(r => r.id).join(', ')}${list.length > 12 ? '…' : ''}.`);
                return;
            }
            case 'faq':
                reply(answerFaq(intent.topic, lang, PROPERTY));
                return;
            case 'help':
                reply(HELP[lang]);
                return;
            case 'unknown':
                askAi(intent.text);
                return;
            default:
        }
    }, [addMessage, reply, lang, rooms, reservations, suggested, askNext, startRegistration, startAudit, onOpenQc, onChangeStatus, onLogRequest, onOpenRepair, readySuites, askAi]);
    handleRef.current = handle;

    const update = (patch) => setDraft(prev => ({ ...prev, ...patch }));

    const doCheckIn = () => {
        if (!summary.details || !summary.checklist.ready || !onCheckIn) return;
        const error = onCheckIn({ ...summary.details, depositHeld: true, rulesAcknowledged: true });
        if (error) {
            setCheckInError(error);
            return;
        }
        setLastCheckedIn({ name: draft.guestName, roomId: summary.room.id });
        reply(lang === 'es'
            ? `${draft.guestName} registrado en la suite ${summary.room.id}. Entregue las llaves e imprima la tarjeta de llave.`
            : `${draft.guestName} is checked in to suite ${summary.room.id}. Hand over the keys and print the keycard slip.`);
        setDraft(emptyRegistration());
        setMode(null);
    };

    const copyAudit = async () => {
        if (!audit) return;
        try {
            await navigator.clipboard.writeText(nightAuditText(audit, PROPERTY));
            if (showToast) showToast(t.copied, 'fa-copy text-emerald-400');
        } catch (e) {
            if (showToast) showToast('Copy failed. Use Print instead.', 'fa-triangle-exclamation text-amber-400');
        }
    };

    const stayValue = draft.plan || (draft.nights ? String(draft.nights) : '');
    const missing = summary.checklist.items.filter(item => !item.ok).map(item => item.label);
    const voiceLabel = voice === 'browser' ? t.voiceBrowser : voice === 'worker' ? t.voiceWorker : voice === 'provider' ? t.voiceProvider : t.voiceNone;

    return (
        <section className="space-y-4" aria-labelledby="assistant-title">
            <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-subtle">{t.eyebrow}</p>
                <h2 id="assistant-title" className="mt-1 font-display text-[26px] leading-none text-fg">{t.title}</h2>
                <p className="mt-2 max-w-3xl text-[13px] leading-relaxed text-fg-muted">{t.intro}</p>
                {isSample && <p className="mt-2 text-[12px] font-semibold text-amber-300">{t.sample}</p>}
            </div>

            <div className="flex flex-wrap gap-2" aria-label={t.jobs}>
                <button type="button" className={CHIP} onClick={() => { addMessage('staff', t.register); startRegistration(); }}>
                    <i className="fa-solid fa-id-card text-[12px]" aria-hidden="true"></i>{t.register}
                </button>
                <button type="button" className={CHIP} onClick={() => handle(lang === 'es' ? 'auditoría nocturna' : 'night audit')}>
                    <i className="fa-solid fa-moon text-[12px]" aria-hidden="true"></i>{t.audit}
                </button>
                <button type="button" className={CHIP} onClick={() => handle(lang === 'es' ? 'quiénes llegan hoy' : 'who arrives today')}>
                    <i className="fa-solid fa-plane-arrival text-[12px]" aria-hidden="true"></i>{t.arrivals}
                </button>
                <button type="button" className={CHIP} onClick={() => handle(lang === 'es' ? 'quiénes salen hoy' : 'who checks out today')}>
                    <i className="fa-solid fa-right-from-bracket text-[12px]" aria-hidden="true"></i>{t.departures}
                </button>
                <button type="button" className={CHIP} onClick={() => handle(lang === 'es' ? 'qué suites están listas' : 'which suites are ready')}>
                    <i className="fa-solid fa-bed text-[12px]" aria-hidden="true"></i>{t.ready}
                </button>
            </div>

            <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
                {/* Conversation */}
                <div className="rounded-xl border border-fg/[0.08] bg-shell-850">
                    <div ref={listRef} className="max-h-[56vh] min-h-[280px] space-y-3 overflow-y-auto p-4" aria-live="polite">
                        {messages.map((m, i) => (
                            <div key={i} className={`flex ${m.from === 'staff' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                                    m.from === 'staff' ? 'bg-brand-600 text-white' : 'border border-fg/[0.08] bg-fg/[0.04] text-fg-2'
                                }`}>
                                    <p className="whitespace-pre-wrap">{m.text}</p>
                                    {m.action && !m.action.done && (
                                        <button
                                            type="button"
                                            className={`${SECONDARY} mt-2`}
                                            onClick={() => {
                                                m.action.run();
                                                setMessages(prev => prev.map((msg, idx) => (idx === i ? { ...msg, action: { ...msg.action, done: true } } : msg)));
                                            }}
                                        >
                                            {m.action.label}
                                        </button>
                                    )}
                                </div>
                            </div>
                        ))}
                        {busy && (
                            <p className="flex items-center gap-2 text-[13px] text-fg-muted">
                                <i className="fa-solid fa-circle-notch animate-spin text-[12px]" aria-hidden="true"></i>…
                            </p>
                        )}
                    </div>

                    <form onSubmit={(e) => { e.preventDefault(); const text = input; setInput(''); handle(text); }} className="flex gap-2 border-t border-fg/[0.07] p-3">
                        <button
                            type="button"
                            disabled={!voice}
                            onClick={() => (listening && stopRef.current ? stopRef.current() : listen())}
                            aria-pressed={listening}
                            title={voice ? (listening ? t.listening : t.talk) : t.voiceNone}
                            className={`inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center gap-2 rounded-md px-3 text-sm font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-40 ${
                                listening ? 'animate-pulse bg-rose-600 text-white' : 'bg-fg/[0.08] text-fg hover:bg-fg/[0.12]'
                            }`}
                        >
                            <i className={`fa-solid ${listening ? 'fa-stop' : 'fa-microphone'} text-[13px]`} aria-hidden="true"></i>
                            <span className="hidden sm:inline">{listening ? t.listening : t.talk}</span>
                        </button>
                        <label htmlFor="assistant-input" className="sr-only">{t.placeholder}</label>
                        <input
                            id="assistant-input"
                            type="text"
                            value={input}
                            maxLength={600}
                            autoComplete="off"
                            onChange={(e) => setInput(e.target.value)}
                            placeholder={t.placeholder}
                            className="min-h-11 flex-1 rounded-md border border-fg/[0.1] bg-fg/[0.04] px-3 py-2 text-sm text-fg-2 placeholder:text-fg-subtle outline-none focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/20"
                        />
                        <button type="submit" disabled={!input.trim()} className={PRIMARY}>
                            <i className="fa-solid fa-paper-plane text-[12px]" aria-hidden="true"></i>{t.send}
                        </button>
                    </form>
                    <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-fg/[0.07] px-4 py-2.5 text-[12px] text-fg-muted">
                        <span>{voiceLabel}</span>
                        {canSpeak() && (
                            <label className="flex cursor-pointer items-center gap-2">
                                <input type="checkbox" checked={speakReplies} onChange={(e) => { setSpeakReplies(e.target.checked); if (!e.target.checked) stopSpeaking(); }} />
                                {t.speakReplies}
                            </label>
                        )}
                        {voice && (
                            <label className="flex cursor-pointer items-center gap-2">
                                <input type="checkbox" checked={handsFree} onChange={(e) => setHandsFree(e.target.checked)} />
                                {t.handsFree}
                            </label>
                        )}
                    </div>
                </div>

                {/* Working paper: registration card or night audit */}
                <div className="space-y-3">
                    {mode === 'register' && (
                        <div className="rounded-xl border border-fg/[0.08] bg-shell-850 p-4">
                            <div className="flex items-center justify-between">
                                <h3 className="font-display text-[18px] text-fg">{t.card}</h3>
                                <button type="button" className="text-[12px] font-semibold text-fg-muted hover:text-fg" onClick={() => { setMode(null); setDraft(emptyRegistration()); }}>{t.cancel}</button>
                            </div>
                            <div className="mt-3 grid grid-cols-2 gap-3">
                                <div className="col-span-2">
                                    <label className={LABEL} htmlFor="da-guest">{t.guest}</label>
                                    <input id="da-guest" className={FIELD} value={draft.guestName} maxLength={80} onChange={(e) => update({ guestName: e.target.value })} />
                                </div>
                                <div>
                                    <label className={LABEL} htmlFor="da-phone">{t.phone}</label>
                                    <input id="da-phone" className={FIELD} value={draft.phone} maxLength={32} inputMode="tel" onChange={(e) => update({ phone: e.target.value, phoneSkipped: !e.target.value })} />
                                </div>
                                <div>
                                    <label className={LABEL} htmlFor="da-stay">{t.stay}</label>
                                    <select
                                        id="da-stay"
                                        className={FIELD}
                                        value={stayValue}
                                        onChange={(e) => {
                                            const v = e.target.value;
                                            const plan = SAGE_STAY_PLANS.find(p => p.id === v && p.nights);
                                            if (plan) update({ plan: plan.id, nights: plan.nights });
                                            else { const s = parseStay(v); update({ plan: null, nights: s ? s.nights : null }); }
                                        }}
                                    >
                                        <option value="">—</option>
                                        {[1, 2, 3, 4, 5, 6].map(n => <option key={n} value={String(n)}>{n}</option>)}
                                        {SAGE_STAY_PLANS.filter(p => p.nights).map(p => <option key={p.id} value={p.id}>{lang === 'es' ? p.es : p.label}</option>)}
                                        {draft.nights && !draft.plan && draft.nights > 6 && <option value={String(draft.nights)}>{draft.nights}</option>}
                                    </select>
                                </div>
                                <div>
                                    <label className={LABEL} htmlFor="da-idtype">{t.idType}</label>
                                    <select id="da-idtype" className={FIELD} value={draft.idType} onChange={(e) => update({ idType: e.target.value })}>
                                        <option value="">—</option>
                                        {ID_TYPES.map(type => <option key={type.id} value={type.id}>{type.label}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={LABEL} htmlFor="da-id4">{t.idLast4}</label>
                                    <input id="da-id4" className={FIELD} value={draft.idLast4} maxLength={4} autoComplete="off" onChange={(e) => update({ idLast4: e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(-4) })} />
                                    <p className="mt-1 text-[10.5px] text-fg-muted">{t.idLast4Hint}</p>
                                </div>
                                <label className="col-span-2 flex min-h-10 cursor-pointer items-center gap-2.5 text-[13px] text-fg-2">
                                    <input type="checkbox" checked={draft.idMatches && draft.ageConfirmed} onChange={(e) => update({ idMatches: e.target.checked, ageConfirmed: e.target.checked })} />
                                    {t.idChecked}
                                </label>
                                <div>
                                    <label className={LABEL} htmlFor="da-plate">{t.plate}</label>
                                    <input id="da-plate" className={FIELD} value={draft.vehiclePlate} maxLength={8} disabled={draft.noVehicle} onChange={(e) => update({ vehiclePlate: e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 8) })} />
                                </div>
                                <div>
                                    <label className={LABEL} htmlFor="da-car">{t.vehicle}</label>
                                    <input id="da-car" className={FIELD} value={draft.vehicleDesc} maxLength={40} disabled={draft.noVehicle} onChange={(e) => update({ vehicleDesc: e.target.value })} />
                                </div>
                                <label className="col-span-2 flex cursor-pointer items-center gap-2.5 text-[13px] text-fg-2">
                                    <input type="checkbox" checked={draft.noVehicle} onChange={(e) => update({ noVehicle: e.target.checked, vehiclePlate: e.target.checked ? '' : draft.vehiclePlate, vehicleDesc: e.target.checked ? '' : draft.vehicleDesc })} />
                                    {t.noCar}
                                </label>
                                <div>
                                    <label className={LABEL} htmlFor="da-pay">{t.payment}</label>
                                    <select id="da-pay" className={FIELD} value={draft.payment} onChange={(e) => update({ payment: e.target.value })}>
                                        <option value="">—</option>
                                        {PAYMENT_METHODS.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={LABEL} htmlFor="da-suite">{t.suite}</label>
                                    <select
                                        id="da-suite"
                                        className={FIELD}
                                        value={draft.roomId == null ? '' : String(draft.roomId)}
                                        onChange={(e) => {
                                            const room = rooms.find(r => String(r.id) === e.target.value);
                                            const result = room ? fillRegistrationStep({ ...draft, rate: null }, 'suite', String(room.id), { rooms, reservations, lang }) : null;
                                            update(result && result.ok ? { roomId: result.draft.roomId, rate: result.draft.rate } : { roomId: null });
                                        }}
                                    >
                                        <option value="">—</option>
                                        {readySuites.map(room => <option key={room.id} value={String(room.id)}>{room.id}{suggested && suggested.id === room.id ? ' ★' : ''}</option>)}
                                    </select>
                                </div>
                                <div>
                                    <label className={LABEL} htmlFor="da-rate">{t.rate}</label>
                                    <input id="da-rate" className={FIELD} type="number" min="0" step="1" disabled={Boolean(draft.plan)} value={draft.rate == null ? '' : draft.rate} onChange={(e) => update({ rate: e.target.value === '' ? null : Math.max(0, Number(e.target.value)) })} />
                                </div>
                                <div className="flex items-end">
                                    <button type="button" className={`${SECONDARY} w-full`} onClick={() => speak(houseRulesScript(lang, PROPERTY), { lang })}>
                                        <i className="fa-solid fa-volume-high text-[12px]" aria-hidden="true"></i>{t.rules}
                                    </button>
                                </div>
                                <label className="col-span-2 flex min-h-10 cursor-pointer items-center gap-2.5 text-[13px] text-fg-2">
                                    <input type="checkbox" checked={draft.rulesAcknowledged} onChange={(e) => update({ rulesAcknowledged: e.target.checked })} />
                                    {t.rulesDone}
                                </label>
                            </div>

                            <dl className="mt-3 space-y-1 border-t border-fg/[0.07] pt-3 text-[13px]">
                                <div className="flex justify-between"><dt className="text-fg-muted">{t.roomTotal}</dt><dd className="text-fg-2">${summary.quote.roomTotal.toFixed(2)}</dd></div>
                                <div className="flex justify-between"><dt className="text-fg-muted">{summary.quote.taxExempt ? t.taxExempt : t.tax}</dt><dd className="text-fg-2">${summary.quote.tax.toFixed(2)}</dd></div>
                                <div className="flex justify-between font-bold"><dt className="text-fg">{t.total}</dt><dd className="text-fg">${summary.quote.total.toFixed(2)}</dd></div>
                                <div className="flex justify-between"><dt className="text-fg-muted">{t.due}</dt><dd className="text-fg-2">${summary.quote.dueAtDesk.toFixed(2)}</dd></div>
                            </dl>
                            <p className="mt-2 text-[11.5px] text-fg-muted">{t.cardNever}</p>

                            {missing.length > 0 && (
                                <p className="mt-2 text-[12px] text-amber-300">{t.notReady}: {missing.join(' · ')}</p>
                            )}
                            {checkInError && <p role="alert" className="mt-2 text-[12px] text-rose-300">{checkInError}</p>}

                            <div className="mt-3 flex flex-wrap gap-2">
                                <button type="button" className={SECONDARY} disabled={!summary.room || !draft.guestName} onClick={() => printHtml(registrationCardHtml(draft, summary, PROPERTY))}>
                                    <i className="fa-solid fa-print text-[12px]" aria-hidden="true"></i>{t.printCard}
                                </button>
                                <button type="button" className={PRIMARY} disabled={!summary.checklist.ready} onClick={doCheckIn}>
                                    <i className="fa-solid fa-key text-[12px]" aria-hidden="true"></i>{t.checkIn}
                                </button>
                            </div>
                        </div>
                    )}

                    {mode !== 'register' && lastCheckedIn && onOpenKeycardSleeve && (
                        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-[13px] text-fg-2">
                            <p>{lastCheckedIn.name} · {t.suite} {lastCheckedIn.roomId}</p>
                            <button type="button" className={`${SECONDARY} mt-2`} onClick={onOpenKeycardSleeve}>
                                <i className="fa-solid fa-id-card-clip text-[12px]" aria-hidden="true"></i>{t.keycard}
                            </button>
                        </div>
                    )}

                    {mode === 'audit' && audit && (
                        <div className="rounded-xl border border-fg/[0.08] bg-shell-850 p-4">
                            <h3 className="font-display text-[18px] text-fg">{t.auditTitle} · {audit.date}</h3>
                            <p className="mt-1 text-[12.5px] text-fg-muted">
                                {audit.counts.occupied}/{audit.counts.total} ({audit.counts.occupancyPct}%) · ✓ {audit.counts.ready} · ✗ {audit.counts.dirty} · ⟳ {audit.counts.cleaning} · ⚠ {audit.counts.outOfOrder}
                            </p>
                            <ul className="mt-3 space-y-1.5 text-[13px]">
                                {audit.items.length === 0 && <li className="text-emerald-300">✓</li>}
                                {audit.items.map((item, i) => (
                                    <li key={i} className="flex gap-2">
                                        <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${item.severity === 'high' ? 'bg-rose-500' : item.severity === 'medium' ? 'bg-amber-400' : 'bg-fg/30'}`} aria-hidden="true"></span>
                                        <span className="text-fg-2">{item.text}</span>
                                    </li>
                                ))}
                            </ul>
                            <div className="mt-3 flex flex-wrap gap-2">
                                <button type="button" className={SECONDARY} onClick={() => printHtml(nightAuditHtml(audit, PROPERTY))}>
                                    <i className="fa-solid fa-print text-[12px]" aria-hidden="true"></i>{t.printAudit}
                                </button>
                                <button type="button" className={SECONDARY} onClick={copyAudit}>
                                    <i className="fa-solid fa-copy text-[12px]" aria-hidden="true"></i>{t.copyAudit}
                                </button>
                                {canSpeak() && (
                                    <button type="button" className={SECONDARY} onClick={() => speak(nightAuditText(audit, PROPERTY), { lang: 'en' })}>
                                        <i className="fa-solid fa-volume-high text-[12px]" aria-hidden="true"></i>{t.readAudit}
                                    </button>
                                )}
                            </div>
                        </div>
                    )}

                    {mode === null && !lastCheckedIn && (
                        <div className="rounded-xl border border-fg/[0.08] bg-shell-850 p-4 text-[13px] text-fg-2">
                            <h3 className="font-display text-[18px] text-fg">{t.jobs}</h3>
                            <ul className="mt-2 list-disc space-y-1 pl-5 text-fg-muted">
                                {(lang === 'es' ? [
                                    'Registro paso a paso: nombre, teléfono, noches, ID (últimos 4), edad, carro, pago, suite',
                                    'Tarjeta de registro impresa para firmar',
                                    'Suite lista sugerida y precio con impuesto',
                                    'Solicitudes y reparaciones anotadas por voz',
                                    'Respuestas a las preguntas de siempre, en inglés o español',
                                    'Auditoría nocturna y nota de entrega de turno'
                                ] : [
                                    'Step-by-step registration: name, phone, nights, ID (last 4), age, car, payment, suite',
                                    'Printed registration card for the guest to sign',
                                    'Suggested ready suite and the price with tax',
                                    'Requests and repairs logged by voice',
                                    'Answers to the questions guests ask all day, in English or Spanish',
                                    'Night audit and shift handover note'
                                ]).map(line => <li key={line}>{line}</li>)}
                            </ul>
                        </div>
                    )}
                </div>
            </div>
        </section>
    );
}
