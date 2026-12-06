import React from 'react';

export default function InventoryNotice({ inventory, onOpenImport, onResetModel, dict }) {
    const isImported = inventory?.source === 'imported';
    const roomCount = inventory?.rooms?.length || 0;
    const importedAt = inventory?.importedAt
        ? new Date(inventory.importedAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })
        : null;

    if (isImported) {
        return (
            <section aria-label="Inventory source" className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-500/25 bg-emerald-500/[0.07] px-3 py-2.5">
                <i className="fa-solid fa-circle-check text-[12px] text-emerald-400" aria-hidden="true"></i>
                <p className="min-w-0 flex-1 text-[11px] font-medium text-fg-3">
                    <strong className="font-bold text-emerald-300">{roomCount} suites from your room list</strong>
                    <span className="text-fg-muted">
                        {' '}· {inventory.fileName || 'Pasted list'}{importedAt ? ` · loaded ${importedAt}` : ''}
                    </span>
                </p>
                <div className="flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={onOpenImport}
                        className="cursor-pointer rounded-md border border-fg/10 bg-fg/[0.04] px-2.5 py-1.5 text-[10.5px] font-semibold text-fg-2 transition hover:bg-fg/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                    >
                        {dict.replaceList}
                    </button>
                    <button
                        type="button"
                        onClick={onResetModel}
                        className="cursor-pointer text-[10.5px] font-semibold text-fg-muted underline-offset-2 transition hover:text-fg hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                    >
                        {dict.resetModel}
                    </button>
                </div>
            </section>
        );
    }

    return (
        <section aria-label="Inventory source" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-3 py-2.5">
            <i className="fa-solid fa-triangle-exclamation text-[12px] text-amber-400" aria-hidden="true"></i>
            <p className="min-w-0 flex-1 text-[11px] font-medium leading-relaxed text-fg-3">
                <span className="mr-1.5 rounded border border-amber-400/40 bg-amber-400/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.12em] text-amber-300">
                    {dict.modelInventoryLabel}
                </span>
                <strong className="font-bold text-fg">Demo inventory — not the owner's room list.</strong>{' '}
                Suite numbers (1–32) and floors (odd suites downstairs, even upstairs) are real; bed types and statuses are placeholders built from public property data.
            </p>
            <button
                type="button"
                onClick={onOpenImport}
                className="flex cursor-pointer items-center gap-1.5 rounded-md border border-amber-400/40 bg-amber-400/10 px-2.5 py-1.5 text-[10.5px] font-bold text-amber-200 transition hover:bg-amber-400/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/70"
            >
                <i className="fa-solid fa-file-arrow-up text-[10px]" aria-hidden="true"></i>
                {dict.loadRoomList}
            </button>
        </section>
    );
}
