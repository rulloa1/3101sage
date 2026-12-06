import React, { useState } from 'react';

// Asks for the staff key so this device can join live sync. Opened from the
// sync indicator when the device has no key, or the Worker refused it.
export default function StaffKeyModal({ isOpen, dict, rejected, onSave, onClose }) {
    const [value, setValue] = useState('');
    if (!isOpen) return null;

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="staff-key-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
            onKeyDown={(e) => { if (e.key === 'Escape') onClose(); }}
        >
            <div className="animate-scaleIn w-full max-w-sm rounded-xl border border-fg/[0.08] bg-shell-850 p-6 text-center shadow-rail">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-300">
                    <i className="fa-solid fa-key text-lg" aria-hidden="true"></i>
                </div>
                <h3 id="staff-key-title" className="mt-3 font-display text-[20px] text-fg">{dict.syncKeyTitle}</h3>
                <p className="mt-1.5 text-[11.5px] leading-relaxed text-fg-muted">{dict.syncKeyDesc}</p>
                {rejected && (
                    <p role="alert" className="mt-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200">{dict.waKeyRejected}</p>
                )}
                <form
                    className="mt-4 flex items-center gap-2"
                    onSubmit={(e) => {
                        e.preventDefault();
                        if (!value.trim()) return;
                        onSave(value.trim());
                        setValue('');
                    }}
                >
                    <input
                        type="password"
                        autoComplete="current-password"
                        autoFocus
                        value={value}
                        onChange={(e) => setValue(e.target.value)}
                        placeholder={dict.waKeyPlaceholder}
                        aria-label={dict.waKeyPlaceholder}
                        className="min-w-0 flex-1 rounded-lg border border-fg/[0.08] bg-shell-900 px-3 py-2 text-[12px] font-medium text-fg-2 placeholder:text-fg-subtle outline-none focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/20"
                    />
                    <button
                        type="submit"
                        disabled={!value.trim()}
                        className="cursor-pointer rounded-lg bg-emerald-600 px-3.5 py-2 text-[11.5px] font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                        {dict.waKeySave}
                    </button>
                </form>
                <button
                    type="button"
                    onClick={onClose}
                    className="mt-3 cursor-pointer rounded-md px-2 py-1 text-[11px] font-semibold text-fg-subtle hover:bg-fg/[0.04] hover:text-fg-3"
                >
                    {dict.syncKeyLater}
                </button>
            </div>
        </div>
    );
}
