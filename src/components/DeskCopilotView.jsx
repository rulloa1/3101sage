import React, { useEffect, useMemo, useRef, useState } from 'react';
import { COPILOT_ROLES, SUGGESTED_PROMPTS, askCopilot, buildOpsSnapshot } from '../services/copilotService';

const T = {
    en: {
        eyebrow: 'AI help for every shift',
        title: 'Desk Copilot',
        intro: 'Ask about rooms, guests, cleaning order, rates or repairs. It sees live room counts and statuses, never guest names, phone numbers or ID details.',
        role: 'Who is asking',
        try: 'Try asking',
        placeholder: 'Ask a question…',
        send: 'Ask',
        thinking: 'Thinking…',
        clear: 'Clear chat',
        enterKey: 'Enter staff key',
        disclaimer: 'AI answers can be wrong. Check anything about money, safety or the law with the manager.'
    },
    es: {
        eyebrow: 'Ayuda de IA en cada turno',
        title: 'Asistente IA',
        intro: 'Pregunte sobre habitaciones, huéspedes, orden de limpieza, tarifas o reparaciones. Ve conteos y estados en vivo, nunca nombres, teléfonos ni datos de ID.',
        role: 'Quién pregunta',
        try: 'Pruebe',
        placeholder: 'Escriba una pregunta…',
        send: 'Preguntar',
        thinking: 'Pensando…',
        clear: 'Borrar chat',
        enterKey: 'Ingresar clave',
        disclaimer: 'La IA puede equivocarse. Confirme con el gerente temas de dinero, seguridad o leyes.'
    }
};

export default function DeskCopilotView({ rooms, reservations, currentLang = 'en', onOpenStaffKey }) {
    const t = T[currentLang] || T.en;
    const lang = currentLang === 'es' ? 'es' : 'en';
    const [role, setRole] = useState('desk');
    const [threads, setThreads] = useState({});
    const [input, setInput] = useState('');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState(null);
    const listRef = useRef(null);
    const thread = threads[role] || [];
    const snapshot = useMemo(() => buildOpsSnapshot(rooms, reservations), [rooms, reservations]);

    useEffect(() => {
        if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight;
    }, [thread.length, busy]);

    const ask = async (text) => {
        const question = String(text || '').trim();
        if (!question || busy) return;
        const history = thread.map(m => ({ role: m.role, content: m.content }));
        setThreads(prev => ({ ...prev, [role]: [...(prev[role] || []), { role: 'user', content: question }] }));
        setInput('');
        setError(null);
        setBusy(true);
        const askedRole = role;
        try {
            const answer = await askCopilot({ role: askedRole, question, history, context: snapshot });
            setThreads(prev => ({ ...prev, [askedRole]: [...(prev[askedRole] || []), { role: 'assistant', content: answer }] }));
        } catch (e) {
            setError({ code: e.code || 'failed', message: e.message });
        } finally {
            setBusy(false);
        }
    };

    return (
        <section className="space-y-4" aria-labelledby="copilot-title">
            <div>
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-subtle">{t.eyebrow}</p>
                <h2 id="copilot-title" className="mt-1 font-display text-[26px] leading-none text-fg">{t.title}</h2>
                <p className="mt-2 max-w-2xl text-[13px] leading-relaxed text-fg-muted">{t.intro}</p>
            </div>

            <div role="radiogroup" aria-label={t.role} className="flex flex-wrap gap-2">
                {COPILOT_ROLES.map(r => {
                    const active = r.id === role;
                    return (
                        <button
                            key={r.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => { setRole(r.id); setError(null); }}
                            className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border px-3.5 py-2 text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70 ${
                                active ? 'border-brand-500/50 bg-brand-500/15 text-fg' : 'border-fg/10 bg-fg/[0.03] text-fg-muted hover:bg-fg/[0.06] hover:text-fg'
                            }`}
                        >
                            <i className={`${r.icon} text-[12px]`} aria-hidden="true"></i>
                            {r[lang]}
                        </button>
                    );
                })}
            </div>

            <div className="rounded-xl border border-fg/[0.08] bg-shell-850">
                <div ref={listRef} className="max-h-[52vh] min-h-[220px] space-y-3 overflow-y-auto p-4" aria-live="polite">
                    {thread.length === 0 && (
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-fg-subtle">{t.try}</p>
                            <div className="mt-2 flex flex-col gap-2">
                                {SUGGESTED_PROMPTS[role][lang].map(prompt => (
                                    <button
                                        key={prompt}
                                        type="button"
                                        onClick={() => ask(prompt)}
                                        className="min-h-11 cursor-pointer rounded-lg border border-fg/[0.08] bg-fg/[0.03] px-3 py-2 text-left text-[13px] text-fg-2 transition hover:border-brand-500/40 hover:bg-fg/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                                    >
                                        {prompt}
                                    </button>
                                ))}
                            </div>
                        </div>
                    )}
                    {thread.map((m, i) => (
                        <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                            <p className={`max-w-[85%] whitespace-pre-wrap rounded-xl px-3.5 py-2.5 text-[13.5px] leading-relaxed ${
                                m.role === 'user' ? 'bg-brand-600 text-white' : 'border border-fg/[0.08] bg-fg/[0.04] text-fg-2'
                            }`}>
                                {m.content}
                            </p>
                        </div>
                    ))}
                    {busy && (
                        <p className="flex items-center gap-2 text-[13px] text-fg-muted">
                            <i className="fa-solid fa-circle-notch animate-spin text-[12px]" aria-hidden="true"></i>{t.thinking}
                        </p>
                    )}
                    {error && (
                        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-[13px] text-amber-200">
                            <span>{error.message}</span>
                            {error.code === 'needs_key' && onOpenStaffKey && (
                                <button type="button" onClick={onOpenStaffKey} className="min-h-11 cursor-pointer rounded-md bg-amber-500 px-3 py-2 text-[12px] font-bold text-[#231500] hover:bg-amber-400">
                                    {t.enterKey}
                                </button>
                            )}
                        </div>
                    )}
                </div>

                <form
                    onSubmit={(e) => { e.preventDefault(); ask(input); }}
                    className="flex gap-2 border-t border-fg/[0.07] p-3"
                >
                    <label htmlFor="copilot-input" className="sr-only">{t.placeholder}</label>
                    <input
                        id="copilot-input"
                        type="text"
                        value={input}
                        maxLength={600}
                        onChange={(e) => setInput(e.target.value)}
                        placeholder={t.placeholder}
                        autoComplete="off"
                        className="min-h-11 flex-1 rounded-md border border-fg/[0.1] bg-fg/[0.04] px-3 py-2 text-sm text-fg-2 placeholder:text-fg-subtle outline-none focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/20"
                    />
                    <button
                        type="submit"
                        disabled={busy || !input.trim()}
                        className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-md bg-brand-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        <i className="fa-solid fa-paper-plane text-[12px]" aria-hidden="true"></i>{t.send}
                    </button>
                    {thread.length > 0 && (
                        <button
                            type="button"
                            onClick={() => { setThreads(prev => ({ ...prev, [role]: [] })); setError(null); }}
                            aria-label={t.clear}
                            title={t.clear}
                            className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded-md border border-fg/10 text-fg-muted transition hover:text-fg"
                        >
                            <i className="fa-solid fa-rotate-left text-[12px]" aria-hidden="true"></i>
                        </button>
                    )}
                </form>
            </div>
            <p className="text-[11.5px] text-fg-muted">{t.disclaimer}</p>
        </section>
    );
}
