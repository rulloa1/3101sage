import React, { useState } from 'react';
import BrandMark from './BrandMark';
import { OYO_LOGO, PROPERTY, LOCATION_LINE, BRAND } from '../constants/brand';
import { i18n } from '../constants/i18n';
import { sendGuestRequest } from '../services/syncService';

// Request types a guest can pick from. Icon + i18n key only — no free text
// required except for the two open-ended ones, so most requests are one tap.
const REQUEST_TYPES = [
    { id: 'towels', icon: 'fa-suitcase-rolling', labelKey: 'grTypeTowels' },
    { id: 'pillows', icon: 'fa-bed', labelKey: 'grTypePillows' },
    { id: 'clean_now', icon: 'fa-broom', labelKey: 'grTypeCleanNow' },
    { id: 'dnd', icon: 'fa-moon', labelKey: 'grTypeDnd' },
    { id: 'maintenance', icon: 'fa-screwdriver-wrench', labelKey: 'grTypeMaintenance' },
    { id: 'other', icon: 'fa-comment-dots', labelKey: 'grTypeOther' }
];

// This page is reached by scanning a suite's printed flyer. It never shows
// other suites or any property data beyond its own room number, and it works
// with no login — the request goes to the RoomSync Worker's one open route,
// which checks it and passes it on to the staff dashboards.
export default function GuestRequestPage({ roomId }) {
    const [lang, setLang] = useState(() => (navigator.language || 'en').toLowerCase().startsWith('es') ? 'es' : 'en');
    const dict = i18n[lang] || i18n.en;

    const [selectedType, setSelectedType] = useState(null);
    const [note, setNote] = useState('');
    const [sending, setSending] = useState(false);
    const [sent, setSent] = useState(false);
    const [failed, setFailed] = useState(false);

    if (!Number.isFinite(roomId)) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-shell-950 px-4 py-10">
                <div className="w-full max-w-sm rounded-2xl border border-fg/[0.08] bg-shell-850 p-6 text-center">
                    <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-rose-400/25 bg-rose-500/10 text-rose-300">
                        <i className="fa-solid fa-link-slash" aria-hidden="true"></i>
                    </div>
                    <h1 className="mt-3 font-display text-[21px] text-fg">{dict.grInvalidTitle}</h1>
                    <p className="mt-1.5 text-[12px] leading-relaxed text-fg-muted">{dict.grInvalidDesc}</p>
                    <p className="mt-4 text-[11px] font-semibold text-fg-subtle">{PROPERTY.deskPhone}</p>
                </div>
            </main>
        );
    }

    const needsNote = selectedType === 'maintenance' || selectedType === 'other';

    const handleSubmit = async () => {
        if (!selectedType || sending) return;
        setSending(true);
        setFailed(false);
        const label = dict[REQUEST_TYPES.find(t => t.id === selectedType).labelKey];
        const started = Date.now();
        const ok = await sendGuestRequest({
            id: `GR_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
            roomId,
            requestType: selectedType,
            label,
            note: note.trim(),
            requestTimestamp: Date.now()
        });
        // A short minimum pause reads as "sending" rather than an instant no-op.
        const wait = Math.max(0, 450 - (Date.now() - started));
        setTimeout(() => {
            setSending(false);
            if (ok) setSent(true);
            else setFailed(true);
        }, wait);
    };

    const handleSendAnother = () => {
        setSelectedType(null);
        setNote('');
        setSent(false);
        setFailed(false);
    };

    return (
        <main className="min-h-screen bg-shell-950 px-4 py-6 text-fg-2">
            <div className="mx-auto w-full max-w-sm space-y-3">
                <header className="flex items-center gap-3">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white p-1.5">
                        <BrandMark className="h-full w-full" />
                    </span>
                    <div className="min-w-0 flex-1">
                        <p className="text-[12.5px] font-extrabold leading-snug text-fg">{PROPERTY.name}</p>
                        <p className="truncate text-[10.5px] font-medium text-fg-muted">{LOCATION_LINE}</p>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">{dict.grEyebrow}</p>
                    </div>
                    <button
                        type="button"
                        onClick={() => setLang(l => (l === 'en' ? 'es' : 'en'))}
                        aria-label={lang === 'en' ? 'Switch to Spanish' : 'Switch to English'}
                        className="flex h-8 flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-fg/[0.08] bg-fg/[0.04] px-2.5 text-[11px] font-bold text-fg-3 transition hover:text-fg"
                    >
                        <i className="fa-solid fa-language text-[12px]"></i>
                        {lang === 'en' ? 'ES' : 'EN'}
                    </button>
                </header>

                <section className="rounded-2xl border border-fg/[0.08] bg-shell-850 p-5">
                    <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-fg-muted">{dict.grSuite}</p>
                    <p className="mt-0.5 font-display text-[34px] leading-none text-fg">{roomId}</p>
                </section>

                {sent ? (
                    <section className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.08] p-6 text-center">
                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-emerald-400/30 bg-emerald-500/15 text-emerald-300">
                            <i className="fa-solid fa-circle-check text-xl" aria-hidden="true"></i>
                        </div>
                        <h1 className="mt-3 font-display text-[22px] text-fg">{dict.grConfirmTitle}</h1>
                        <p className="mt-1.5 text-[12px] leading-relaxed text-fg-3">{dict.grConfirmDesc}</p>
                        <button
                            type="button"
                            onClick={handleSendAnother}
                            className="mt-4 w-full cursor-pointer rounded-lg bg-fg/[0.08] px-4 py-2.5 text-[12px] font-semibold text-fg transition hover:bg-fg/[0.14]"
                        >
                            {dict.grSendAnother}
                        </button>
                    </section>
                ) : (
                    <section className="space-y-3 rounded-2xl border border-fg/[0.08] bg-shell-850 p-5">
                        <h1 className="font-display text-[21px] leading-none text-fg">{dict.grTitle}</h1>

                        <div className="grid grid-cols-2 gap-2">
                            {REQUEST_TYPES.map((type) => (
                                <button
                                    key={type.id}
                                    type="button"
                                    aria-pressed={selectedType === type.id}
                                    onClick={() => setSelectedType(type.id)}
                                    className={`flex flex-col items-center gap-1.5 rounded-xl border p-3.5 text-center text-[11.5px] font-bold transition active:scale-[0.98] ${
                                        selectedType === type.id
                                            ? 'border-brand-400/60 bg-brand-500/15 text-fg'
                                            : 'border-fg/[0.08] bg-fg/[0.03] text-fg-3 hover:bg-fg/[0.07]'
                                    }`}
                                >
                                    <i className={`fa-solid ${type.icon} text-base`} aria-hidden="true"></i>
                                    <span>{dict[type.labelKey]}</span>
                                </button>
                            ))}
                        </div>

                        {needsNote && (
                            <div>
                                <label htmlFor="gr-note" className="mb-1 block text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted">
                                    {dict.grNoteLabel}
                                </label>
                                <textarea
                                    id="gr-note"
                                    value={note}
                                    onChange={(e) => setNote(e.target.value)}
                                    placeholder={dict.grNotePlaceholder}
                                    rows={3}
                                    maxLength={500}
                                    className="w-full rounded-md border border-fg/[0.1] bg-fg/[0.04] p-2.5 text-xs font-medium text-fg-2 placeholder:text-fg-subtle outline-none transition focus:border-brand-500/50 focus:bg-fg/[0.06] focus:ring-2 focus:ring-brand-500/20"
                                />
                            </div>
                        )}

                        {failed && (
                            <p role="alert" className="rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-[11.5px] font-semibold text-rose-200">
                                {dict.grSendFailed} {PROPERTY.deskPhone}
                            </p>
                        )}

                        <button
                            type="button"
                            onClick={handleSubmit}
                            disabled={!selectedType || sending}
                            className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-3 text-[13px] font-bold text-white transition hover:bg-brand-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            {sending ? (
                                <><i className="fa-solid fa-circle-notch fa-spin"></i> {dict.grSending}</>
                            ) : (
                                <><i className="fa-solid fa-paper-plane"></i> {dict.grSubmit}</>
                            )}
                        </button>
                    </section>
                )}

                <footer className="rounded-2xl border border-fg/[0.06] bg-shell-900 p-4">
                    <a
                        href={`tel:${PROPERTY.deskPhone.replace(/[^\d+]/g, '')}`}
                        className="flex items-center justify-center gap-2 rounded-lg bg-fg/[0.06] px-3 py-2.5 text-[12px] font-semibold text-fg transition hover:bg-fg/[0.1]"
                    >
                        <i className="fa-solid fa-phone text-[11px]" aria-hidden="true"></i>
                        {dict.grCallDesk} &middot; {PROPERTY.deskPhone}
                    </a>
                </footer>
            </div>
        </main>
    );
}
