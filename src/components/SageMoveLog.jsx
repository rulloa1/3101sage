import React, { useMemo, useState } from 'react';
import { sageMoveLog } from '../services/transferService';

// Guests moved from the OYO garage rooms to the Sage Rd suites (last 30
// days). Shown in the All and Sage Rd views of the front desk only; the OYO
// view does not show it.
export default function SageMoveLog({ ledger, currentLang }) {
    const spanish = currentLang === 'es';
    const [open, setOpen] = useState(false);
    const entries = useMemo(() => sageMoveLog(ledger), [ledger]);

    if (entries.length === 0) return null;

    const when = (at) => new Date(at).toLocaleString(spanish ? 'es-US' : 'en-US', {
        month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit'
    });

    return (
        <div className="overflow-hidden rounded-xl border border-fg/[0.07] bg-shell-850">
            <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpen(o => !o)}
                className="flex w-full cursor-pointer items-center justify-between px-4 py-3 transition hover:bg-fg/[0.03]"
            >
                <div className="flex items-center gap-2.5">
                    <i className="fa-solid fa-right-left text-[10px] text-fg-subtle" aria-hidden="true"></i>
                    <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-fg-2">
                        {spanish ? 'Movidos a Sage Rd' : 'Moved to Sage Rd'}
                    </span>
                    <span className="rounded-md border border-fg/10 bg-fg/[0.06] px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-fg-3">
                        {entries.length}
                    </span>
                </div>
                <i className={`fa-solid fa-chevron-${open ? 'up' : 'down'} text-[10px] text-fg-subtle`} aria-hidden="true"></i>
            </button>

            {open && (
                <div className="max-h-72 divide-y divide-fg/[0.05] overflow-y-auto border-t border-fg/[0.06]">
                    {entries.map(entry => (
                        <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5">
                            <div className="flex min-w-0 items-center gap-3">
                                <div className="flex h-9 flex-shrink-0 items-center justify-center gap-1 rounded-md bg-fg/[0.08] px-2 text-[12px] font-extrabold tabular-nums text-fg">
                                    <span className="text-fg-muted">{entry.from ?? '—'}</span>
                                    <i className="fa-solid fa-arrow-right text-[9px] text-fg-subtle" aria-hidden="true"></i>
                                    <span>{entry.roomId}</span>
                                </div>
                                <div className="min-w-0">
                                    <div className="truncate text-[11.5px] font-semibold text-fg">
                                        {entry.guest || (spanish ? 'Huésped' : 'Guest')}
                                    </div>
                                    <div className="truncate text-[10px] font-medium text-fg-subtle">
                                        {spanish ? 'OYO → Sage Rd' : 'OYO → Sage Rd'}{entry.note ? ` · ${entry.note}` : ''}
                                    </div>
                                </div>
                            </div>
                            <span className="text-[10px] font-medium tabular-nums text-fg-subtle">{when(entry.at)}</span>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
