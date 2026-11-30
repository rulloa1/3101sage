import React from 'react';

export default function Toast({ toast }) {
    if (!toast || !toast.visible) return null;

    return (
        <div
            role="status"
            aria-live="polite"
            className="animate-slideUp pointer-events-none fixed bottom-5 right-5 z-[60] max-w-[calc(100vw-2.5rem)]"
        >
            <div className="flex items-center gap-3 rounded-lg border border-white/15 bg-shell-800/95 px-4 py-2.5 text-[12px] font-medium text-slate-100 shadow-rail backdrop-blur-sm">
                <i className={`fa-solid ${toast.icon || 'fa-circle-check text-emerald-400'} text-[13px]`}></i>
                <span className="leading-snug">{toast.message}</span>
            </div>
        </div>
    );
}
