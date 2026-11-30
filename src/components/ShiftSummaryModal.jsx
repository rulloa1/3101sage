import React from 'react';
import { todayCheckouts } from '../services/checkoutService';
import { collectedOn, folioTotals, getFolio, lastDropBatch, ledgerTotals, money } from '../services/folioService';

export default function ShiftSummaryModal({
    isOpen,
    onClose,
    rooms,
    inventory,
    checkoutLog,
    todayEarlyFees,
    ledger,
    onCopy
}) {
    if (!isOpen) return null;

    const clean = rooms.filter(r => r.status === 'clean').length;
    const inProgress = rooms.filter(r => r.status === 'cleaning').length;
    const dirty = rooms.filter(r => r.status === 'dirty').length;
    const occupied = rooms.filter(r => r.status === 'occupied').length;
    const maint = rooms.filter(r => r.status === 'maintenance' || r.status === 'dnd').length;
    const total = rooms.length;
    const readyPct = total > 0 ? Math.round((clean / total) * 100) : 0;
    const flaggedRooms = rooms.filter(r => r.notes && r.notes.trim().length > 0);

    const inventoryLine = inventory?.source === 'imported'
        ? `Imported list: ${inventory.fileName || 'pasted list'} (${inventory.importedAt ? new Date(inventory.importedAt).toLocaleString() : 'unknown time'})`
        : 'WORKING MODEL — suite numbers, wing split and bed mix are placeholders';

    // Cash position for the handoff: what came in (folio cash plus the early
    // check-in fees, which are cash the desk is already holding), what is still
    // owed, what is physically in the drawer, and the last drop — labelled with
    // the day it happened so an older batch is never read as this shift's.
    const cashLedger = ledger || { folios: {}, envelopes: [] };
    const cashTotals = ledgerTotals(cashLedger, rooms);
    const folioCashToday = collectedOn(cashLedger, new Date(), 'cash');
    // Early check-in fees are posted into the ledger as a charge plus a cash
    // payment, so they are already inside folioCashToday. Only fees that never
    // reached a ledger (recorded before this link existed) are added on top —
    // counting all of them again double-booked the same cash.
    const earlyCashToday = (todayEarlyFees || []).reduce((sum, fee) => sum + (Number(fee.fee) || 0), 0);
    const earlyCashInLedger = Object.values(cashLedger.folios || {}).reduce((total, folio) => {
        return folio.payments.reduce((sum, payment) => {
            const isEarlyCash = payment.method === 'cash' && payment.source === 'early-checkin';
            const isToday = new Date(payment.at).toDateString() === new Date().toDateString();
            return isEarlyCash && isToday ? sum + money(payment.amount) : sum;
        }, total);
    }, 0);
    const earlyCashOutsideLedger = Math.max(0, money(earlyCashToday - earlyCashInLedger));
    const cashCollectedToday = money(folioCashToday + earlyCashOutsideLedger);
    const lastDrop = lastDropBatch(cashLedger);
    const shiftStart = (() => {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        return start.getTime();
    })();
    const dropThisShift = Boolean(lastDrop && Number(lastDrop.at) >= shiftStart);
    const dropAt = lastDrop ? new Date(lastDrop.at) : null;
    const dropDetail = lastDrop
        ? `${lastDrop.id} — $${lastDrop.amount.toFixed(2)} (${lastDrop.count} envelope${lastDrop.count === 1 ? '' : 's'})`
        : '';
    const dropLine = !lastDrop
        ? 'None this shift'
        : dropThisShift
            ? `${dropDetail} at ${dropAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
            : `None this shift (last: ${dropDetail}, ${dropAt.toLocaleDateString([], { month: 'short', day: 'numeric' })} ${dropAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`;

    // Who to collect from next shift: biggest balance first, with the guest name
    // the folio carries so the desk can match it to a face at the counter.
    const owingRows = rooms
        .map((room) => {
            const folio = getFolio(cashLedger, room.id);
            return { room, folio, balance: folioTotals(folio).balance };
        })
        .filter((row) => row.balance > 0)
        .sort((a, b) => b.balance - a.balance || a.room.id - b.room.id)
        .map(({ room, folio, balance }) => {
            const who = `${room.id}  ${folio.guest || 'no guest'}`.slice(0, 30).padEnd(30);
            return `    ${who} $${balance.toFixed(2)}`;
        });

    const cashLine = (label, value) => `${label.padEnd(26)}${value}`;
    const cashSection = [
        'CASH LEDGER',
        cashLine('Cash collected today:', `$${cashCollectedToday.toFixed(2)}`),
        cashLine('  Cash folio payments:', `$${money(folioCashToday).toFixed(2)}`),
        ...(earlyCashInLedger > 0 ? [cashLine('    of which early fees:', `$${money(earlyCashInLedger).toFixed(2)}`)] : []),
        ...(earlyCashOutsideLedger > 0 ? [cashLine('  Fees not in ledger:', `$${earlyCashOutsideLedger.toFixed(2)}`)] : []),
        cashLine('Dues outstanding:', `$${cashTotals.outstanding.toFixed(2)} (${cashTotals.owing} suite${cashTotals.owing === 1 ? '' : 's'})`),
        ...owingRows,
        cashLine('Cash in open envelopes:', `$${cashTotals.cashInDrawer.toFixed(2)} (${cashTotals.openEnvelopes} envelope${cashTotals.openEnvelopes === 1 ? '' : 's'})`),
        cashLine('Last drop batch:', dropLine)
    ].join('\n');

    const checkouts = todayCheckouts(checkoutLog || []);
    const checkoutLines = checkouts.length > 0
        ? checkouts.map(c => `  • Room ${c.roomId} — ${c.guestName || 'Guest'} @ ${new Date(c.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`).join('\n')
        : '  • None recorded';

    // Early check-in fees are tracked in the app all shift; the handoff report
    // has to show the money collected, not just the room states.
    const earlyFees = todayEarlyFees || [];
    const earlyTotal = earlyFees.reduce((sum, fee) => sum + (Number(fee.fee) || 0), 0);
    const earlyFeeLines = earlyFees.length > 0
        ? earlyFees.map(f => `  • Room ${f.roomId} — $${(Number(f.fee) || 0).toFixed(2)} — ${f.guest || 'Guest'} @ ${new Date(f.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`).join('\n')
        : '  • None collected';

    const report = `===========================================
ROOMSYNC PRO OPERATIONAL REPORT | 3101 SAGE RD
Generated: ${new Date().toLocaleString()}
===========================================
INVENTORY SOURCE:
${inventoryLine}
-------------------------------------------
Total Rooms:       ${total}
Clean & Ready:     ${clean} (${readyPct}%)
In Progress:       ${inProgress}
Dirty / Vacant:    ${dirty}
Occupied:          ${occupied}
Maintenance / DND: ${maint}
-------------------------------------------
CHECKOUTS TODAY (${checkouts.length}):
${checkoutLines}
-------------------------------------------
EARLY CHECK-IN REVENUE (${earlyFees.length}):
${earlyFeeLines}
  TOTAL COLLECTED: $${earlyTotal.toFixed(2)}
-------------------------------------------
${cashSection}
-------------------------------------------
FLAGGED ROOMS & SPECIAL NOTES:
${flaggedRooms.length > 0 ? flaggedRooms.map(r => `• Room ${r.id} (${r.status.toUpperCase()}): ${r.notes}`).join('\n') : '• None reported'}
===========================================
${inventory?.source === 'imported' ? 'Inventory: owner room list' : 'NOTE: demo inventory — not the owner\'s key list.'}`;

    const handleCopy = () => {
        const succeeded = () => {
            onCopy("Shift report copied to clipboard!", "fa-copy text-amber-400");
            onClose();
        };
        const failed = () => {
            onCopy("Unable to copy automatically — select the text to copy", "fa-triangle-exclamation text-rose-400");
        };

        // navigator.clipboard is unavailable on plain http origins, so keep a
        // textarea fallback for older browsers and non-secure contexts.
        const fallbackCopy = () => {
            try {
                const area = document.createElement('textarea');
                area.value = report;
                area.setAttribute('readonly', '');
                area.style.position = 'fixed';
                area.style.top = '-1000px';
                area.style.opacity = '0';
                document.body.appendChild(area);
                area.select();
                const ok = document.execCommand('copy');
                document.body.removeChild(area);
                ok ? succeeded() : failed();
            } catch (e) {
                failed();
            }
        };

        if (navigator.clipboard && window.isSecureContext) {
            navigator.clipboard.writeText(report).then(succeeded).catch(fallbackCopy);
        } else {
            fallbackCopy();
        }
    };

    return (
        <div 
            role="dialog" 
            aria-modal="true" 
            aria-labelledby="shift-summary-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className="animate-scaleIn w-full max-w-lg space-y-4 rounded-xl border border-white/[0.08] bg-shell-850 p-6 shadow-rail">
                <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">End of shift</p>
                        <h3 id="shift-summary-title" className="mt-1 font-display text-[21px] leading-none text-white">Operational Shift Summary</h3>
                    </div>
                    <button 
                        type="button"
                        onClick={onClose} 
                        aria-label="Close shift report"
                        className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-slate-400 transition hover:bg-white/[0.07] hover:text-white"
                    >
                        <i className="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div className="max-h-72 select-all space-y-2 overflow-y-auto whitespace-pre-wrap break-words rounded-md border border-white/[0.08] bg-shell-900 p-4 font-mono text-[11px] leading-relaxed text-slate-300">
                    {report}
                </div>

                <div className="flex justify-end gap-2 border-t border-white/[0.07] pt-3">
                    <button 
                        type="button" 
                        onClick={onClose} 
                        className="cursor-pointer rounded-md px-3.5 py-2 text-[11px] font-semibold text-slate-400 transition hover:bg-white/[0.06] hover:text-white"
                    >
                        Close
                    </button>
                    <button 
                        type="button" 
                        onClick={handleCopy} 
                        className="flex cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-4 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-brand-500 active:scale-[0.98]"
                    >
                        <i className="fa-regular fa-copy"></i> Copy
                    </button>
                </div>
            </div>
        </div>
    );
}
