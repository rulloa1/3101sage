import React from 'react';

export default function InventoryNotice({ inventory, onOpenImport, dict }) {
    const isImported = inventory?.source === 'imported';

    // Once a list is loaded the desk doesn't need a reminder; the room list
    // stays one click away in the top bar and the sidebar. Only the "no list
    // loaded" prompt shows.
    if (isImported) return null;

    return (
        <section aria-label="Inventory source" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber-500/25 bg-amber-500/[0.07] px-3 py-2.5">
            <i className="fa-solid fa-triangle-exclamation text-[12px] text-amber-400" aria-hidden="true"></i>
            <p className="min-w-0 flex-1 text-[11px] font-medium leading-relaxed text-fg-3">
                No room list loaded. Import the verified room list or add suites at the front desk.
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
