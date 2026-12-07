import React, { useEffect, useMemo, useState } from 'react';
import { getStatusConfig } from '../constants/i18n';
import {
    buildRoomListTemplate,
    parseRoomListText,
    toRoomCsv
} from '../constants/inventory';

function downloadFile(name, content, type = 'text/csv;charset=utf-8') {
    try {
        const blob = new Blob([content], { type });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (e) {
        // Download may be blocked; the current list is still visible on screen.
    }
}

const eyebrow = 'text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle';
const fieldLabel = 'block text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted';
const ghostButton = 'flex cursor-pointer items-center gap-1.5 rounded-md border border-fg/[0.12] bg-fg/[0.05] px-3 py-2 text-[11px] font-semibold text-fg-2 transition hover:border-fg/[0.22] hover:bg-fg/[0.09] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30';

export default function RoomListModal({
    isOpen,
    onClose,
    inventory,
    onImport,
    oyoRoomsMissing = 0,
    onAddOyoRooms,
    sageRoomsMissing = 0,
    onAddSageRooms
}) {
    const [text, setText] = useState('');
    const [fileName, setFileName] = useState('');
    const [fileError, setFileError] = useState('');

    useEffect(() => {
        if (isOpen) {
            setText('');
            setFileName('');
            setFileError('');
        }
    }, [isOpen]);

    const parsed = useMemo(
        () => (text.trim() ? parseRoomListText(text) : { rooms: [], errors: [], warnings: [] }),
        [text]
    );

    if (!isOpen) return null;

    const hasInput = text.trim().length > 0;
    const canImport = hasInput && parsed.rooms.length > 0 && parsed.errors.length === 0;
    const floorCount = new Set(parsed.rooms.map(room => room.floor)).size;

    const handleFile = async (event) => {
        const file = event.target.files && event.target.files[0];
        if (!file) return;

        if (file.size > 1024 * 1024) {
            setFileError('That file is over 1 MB. Trim the list or paste only the room rows.');
            return;
        }

        try {
            const content = await file.text();
            setText(content);
            setFileName(file.name);
            setFileError('');
        } catch (e) {
            setFileError('Could not read that file. Try a .csv or .json export.');
        }
    };

    return (
        <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="room-list-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className="animate-scaleIn max-h-[92vh] w-full max-w-2xl space-y-4 overflow-y-auto rounded-xl border border-fg/[0.08] bg-shell-850 p-6 shadow-rail">
                <div className="flex items-start justify-between gap-3 border-b border-fg/[0.07] pb-3">
                    <div className="flex items-start gap-3">
                        <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg border border-fg/[0.08] bg-fg/[0.06] text-lg text-brand-300">
                            <i className="fa-solid fa-file-arrow-up"></i>
                        </div>
                        <div>
                            <p className={eyebrow}>Inventory</p>
                            <h3 id="room-list-title" className="mt-1 font-display text-[21px] leading-none text-fg">
                                Load the property's real room list
                            </h3>
                            <p className="mt-1.5 text-[11px] font-medium text-fg-muted">
                                Updates room inventory for every device synced to this property
                            </p>
                        </div>
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close room list importer"
                        className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-fg/[0.07] hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
                    >
                        <i className="fa-solid fa-xmark"></i>
                    </button>
                </div>

                {onAddSageRooms && sageRoomsMissing > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-fg/[0.1] bg-fg/[0.04] p-3.5">
                        <div className="min-w-0">
                            <p className="text-[12px] font-bold text-fg">Sage Rd suites</p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-fg-muted">
                                Adds {sageRoomsMissing} suites, numbered 1–32, in three sections (9–16, 1–8, 17–32), ahead of the OYO rooms. Rooms already on the list are left as they are.
                            </p>
                        </div>
                        <button type="button" onClick={onAddSageRooms}
                            className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-2 text-[11.5px] font-bold text-white transition hover:bg-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
                            <i className="fa-solid fa-circle-plus" aria-hidden="true"></i>
                            Add {sageRoomsMissing} suites
                        </button>
                    </div>
                )}

                {onAddOyoRooms && oyoRoomsMissing > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-fg/[0.1] bg-fg/[0.04] p-3.5">
                        <div className="min-w-0">
                            <p className="text-[12px] font-bold text-fg">OYO garage rooms</p>
                            <p className="mt-0.5 text-[11px] leading-relaxed text-fg-muted">
                                Adds {oyoRoomsMissing} rooms, numbered 101–110 through 501–510, next to the Sage Rd suites. Rooms already on the list are left as they are.
                            </p>
                        </div>
                        <button type="button" onClick={onAddOyoRooms}
                            className="flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-2 text-[11.5px] font-bold text-white transition hover:bg-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400">
                            <i className="fa-solid fa-circle-plus" aria-hidden="true"></i>
                            Add {oyoRoomsMissing} rooms
                        </button>
                    </div>
                )}

                <div className="rounded-md border border-brass-400/30 border-l-2 border-l-brass-400 bg-brass-500/[0.08] p-3.5 text-[11px] leading-relaxed text-brass-200">
                    Suites already on the board keep their current status, cleaning timer, QR sign-in, guest and notes — only new suites take the status in the file. The template lists all 82 rooms (Sage 1–32 and garage 101–510) with a <b>guest</b> column for occupied suites.
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <button
                        type="button"
                        onClick={() => downloadFile('3101-sage-room-list-template.csv', buildRoomListTemplate())}
                        className={ghostButton}
                    >
                        <i className="fa-solid fa-download text-brass-300"></i>
                        CSV template · 82 rooms
                    </button>
                    <button
                        type="button"
                        onClick={() => downloadFile('3101-sage-current-inventory.csv', toRoomCsv(inventory.rooms))}
                        className={ghostButton}
                    >
                        <i className="fa-regular fa-file-lines text-brass-300"></i>
                        Export current list
                    </button>
                    <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-fg-subtle">
                        CSV columns: suite, floor, wing, type, status, guest, notes
                    </span>
                </div>

                <div className="space-y-2">
                    <label
                        htmlFor="room-list-file"
                        className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-fg/[0.15] bg-fg/[0.03] px-4 py-5 text-center transition hover:border-brand-500/40 hover:bg-fg/[0.05]"
                    >
                        <i className="fa-solid fa-cloud-arrow-up text-lg text-brand-300"></i>
                        <span className="text-xs font-semibold text-fg-2">
                            Choose a .csv or .json file
                        </span>
                        <span className="text-[10px] uppercase tracking-[0.12em] text-fg-subtle">or paste the rows below</span>
                        <input
                            id="room-list-file"
                            type="file"
                            accept=".csv,.json,text/csv,application/json"
                            onChange={handleFile}
                            className="sr-only"
                        />
                    </label>

                    {fileName && (
                        <p className="text-[11px] font-semibold text-brass-200">
                            <i className="fa-solid fa-paperclip mr-1"></i>{fileName}
                        </p>
                    )}

                    <label htmlFor="room-list-text" className={fieldLabel}>
                        Paste room list
                    </label>
                    <textarea
                        id="room-list-text"
                        value={text}
                        onChange={(e) => { setText(e.target.value); setFileName(''); }}
                        rows={5}
                        spellCheck={false}
                        placeholder={'suite,floor,wing,type,status,notes\n1,1,Rooms 1–8,2-Queen Suite,clean,\n2,2,Rooms 1–8,1BR Queen Suite,dirty,Check-in 3 PM'}
                        className="w-full rounded-md border border-fg/[0.1] bg-fg/[0.04] p-3 font-mono text-[11px] leading-relaxed text-fg-2 placeholder:text-slate-600 outline-none transition focus:border-brand-500/40 focus:bg-fg/[0.06] focus:ring-2 focus:ring-brand-500/20"
                    />
                </div>

                {fileError && (
                    <p className="rounded-md border border-rose-400/30 bg-rose-500/10 p-2.5 text-[11px] font-semibold text-rose-200">
                        {fileError}
                    </p>
                )}

                {hasInput && parsed.errors.length > 0 && (
                    <div aria-live="polite" className="space-y-1.5 rounded-md border border-rose-400/30 bg-rose-500/10 p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-rose-300">
                            Fix {parsed.errors.length} issue{parsed.errors.length === 1 ? '' : 's'} before loading
                        </p>
                        <ul className="max-h-28 space-y-1 overflow-y-auto text-[11px] font-medium text-rose-200">
                            {parsed.errors.slice(0, 12).map((error, index) => (
                                <li key={index}>{error}</li>
                            ))}
                        </ul>
                        {parsed.errors.length > 12 && (
                            <p className="text-[10px] font-semibold text-rose-300">
                                …and {parsed.errors.length - 12} more.
                            </p>
                        )}
                    </div>
                )}

                {hasInput && parsed.warnings.length > 0 && (
                    <div aria-live="polite" className="space-y-1.5 rounded-md border border-brass-400/30 bg-brass-500/[0.08] p-3">
                        <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-brass-300">
                            Warnings
                        </p>
                        <ul className="max-h-24 space-y-1 overflow-y-auto text-[11px] font-medium text-brass-200">
                            {parsed.warnings.slice(0, 8).map((warning, index) => (
                                <li key={index}>{warning}</li>
                            ))}
                        </ul>
                    </div>
                )}

                {canImport && (
                    <div className="space-y-2">
                        <div aria-live="polite" className="flex flex-wrap items-center gap-2 rounded-md border border-fg/[0.08] bg-shell-900 p-3 text-[11px] font-semibold text-fg-2">
                            <i className="fa-solid fa-circle-check text-emerald-400"></i>
                            <span>
                                <span className="font-display text-sm text-fg">{parsed.rooms.length}</span> suites
                                <span className="mx-1.5 text-slate-600">/</span>
                                <span className="font-display text-sm text-fg">{floorCount}</span> floor{floorCount === 1 ? '' : 's'} ready to load
                            </span>
                        </div>

                        <div className="overflow-x-auto rounded-md border border-fg/[0.08]">
                            <table className="w-full text-left text-[11px]">
                                <thead className="border-b border-fg/[0.08] bg-shell-900 text-[10px] uppercase tracking-[0.12em] text-fg-subtle">
                                    <tr>
                                        <th className="px-2 py-2 font-semibold sm:px-2.5">Suite</th>
                                        <th className="hidden px-2.5 py-2 font-semibold sm:table-cell">Floor</th>
                                        <th className="hidden px-2.5 py-2 font-semibold sm:table-cell">Wing</th>
                                        <th className="hidden px-2.5 py-2 font-semibold sm:table-cell">Type</th>
                                        <th className="px-2 py-2 font-semibold sm:px-2.5">Status</th>
                                        <th className="px-2 py-2 font-semibold sm:px-2.5">Guest</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-fg/[0.05]">
                                    {parsed.rooms.slice(0, 6).map((room) => {
                                        const cfg = getStatusConfig(room.status, 'en');
                                        return (
                                            <tr key={room.id} className="text-fg-3">
                                                <td className="px-2 py-1.5 font-semibold tabular-nums text-fg sm:px-2.5">{room.id}</td>
                                                <td className="hidden px-2.5 py-1.5 tabular-nums sm:table-cell">{room.floor}</td>
                                                <td className="hidden px-2.5 py-1.5 sm:table-cell">{room.wing || '—'}</td>
                                                <td className="hidden px-2.5 py-1.5 sm:table-cell">{room.type}</td>
                                                <td className="px-2 py-1.5 sm:px-2.5">
                                                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-fg/10 bg-fg/[0.05] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.1em] text-fg-3">
                                                        <span className={`h-1.5 w-1.5 rounded-full ${cfg.dot}`}></span>
                                                        {cfg.label}
                                                    </span>
                                                </td>
                                                <td className="max-w-[7rem] truncate px-2 py-1.5 sm:max-w-none sm:px-2.5">{room.guestName || '—'}</td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                        {parsed.rooms.length > 6 && (
                            <p className="text-[10px] font-medium uppercase tracking-[0.1em] text-fg-subtle">
                                Showing the first 6 of {parsed.rooms.length} suites.
                            </p>
                        )}
                    </div>
                )}

                <div className="sticky bottom-0 z-10 -mx-6 -mb-6 mt-2 flex flex-wrap items-center justify-between gap-2 rounded-b-xl border-t border-fg/[0.07] bg-shell-850/95 px-6 pb-4 pt-3 backdrop-blur">
                    <div className="flex gap-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="cursor-pointer rounded-md px-3.5 py-2 text-[11px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/30"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            onClick={() => onImport(parsed.rooms, fileName || 'pasted list')}
                            disabled={!canImport}
                            className="flex cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-4 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-brand-500 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/40 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                            <i className="fa-solid fa-file-import"></i>
                            <span>Load {parsed.rooms.length > 0 ? `${parsed.rooms.length} suites` : 'room list'}</span>
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
