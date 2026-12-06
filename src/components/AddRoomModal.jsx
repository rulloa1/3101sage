import React, { useEffect, useMemo, useState } from 'react';

const MAX_FLOOR = 60;

const FIELD = 'w-full rounded-md border border-fg/[0.1] bg-fg/[0.04] p-2.5 text-xs font-semibold text-fg-2 placeholder:text-fg-subtle outline-none transition focus:border-brand-500/50 focus:bg-fg/[0.06] focus:ring-2 focus:ring-brand-500/20 [&_option]:bg-shell-850 [&_option]:text-fg-2';
const LABEL = 'block text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-muted mb-1';

// Suites are numbered with the floor leading (101 → 1, 1203 → 12), which is the
// same convention the room-list importer documents.
function floorFromSuite(suite) {
    const text = String(suite);
    if (text.length < 3) return null;
    const derived = Number(text.slice(0, -2));
    return Number.isInteger(derived) && derived >= 1 && derived <= MAX_FLOOR ? derived : null;
}

export default function AddRoomModal({ isOpen, onClose, onAddRoom, existingRoomIds, existingFloors }) {
    const [roomId, setRoomId] = useState('');
    const [type, setType] = useState('');
    const [floor, setFloor] = useState('');
    const [status, setStatus] = useState('');
    const [notes, setNotes] = useState('');
    const [error, setError] = useState('');

    // A closed dialog must not reopen holding last shift's half-typed room.
    useEffect(() => {
        if (!isOpen) return;
        setRoomId('');
        setType('');
        setFloor('');
        setStatus('');
        setNotes('');
        setError('');
    }, [isOpen]);

    // Offer every floor the property actually uses (an imported list can run
    // past floor 4), plus room to grow and the floor the suite number implies.
    const floorOptions = useMemo(() => {
        const floors = new Set([1, 2, 3, 4]);
        (existingFloors || []).forEach((value) => {
            const parsed = Number(value);
            if (Number.isInteger(parsed) && parsed >= 1 && parsed <= MAX_FLOOR) floors.add(parsed);
        });
        const implied = floorFromSuite(roomId);
        if (implied) floors.add(implied);
        const current = Number(floor);
        if (Number.isInteger(current) && current >= 1 && current <= MAX_FLOOR) floors.add(current);
        return [...floors].sort((a, b) => a - b);
    }, [existingFloors, roomId, floor]);

    if (!isOpen) return null;

    const handleRoomIdChange = (e) => {
        const val = e.target.value.replace(/\D/g, '');
        setRoomId(val);
        setError('');
    };

    const handleSubmit = (e) => {
        e.preventDefault();

        if (!/^\d{1,5}$/.test(roomId)) {
            setError('Enter the suite number as digits only (e.g. 106, 1203).');
            return;
        }
        const numId = Number(roomId);
        if (numId < 1) {
            setError('Suite number must be greater than zero.');
            return;
        }
        if ((existingRoomIds || []).includes(numId)) {
            setError(`Room ${numId} already exists in inventory.`);
            return;
        }

        if (!type || !status) {
            setError('Select the suite type and its current status.');
            return;
        }

        const numFloor = Number(floor);
        if (!Number.isInteger(numFloor) || numFloor < 1 || numFloor > MAX_FLOOR) {
            setError(`Floor must be a whole number between 1 and ${MAX_FLOOR}.`);
            return;
        }

        onAddRoom({
            id: numId,
            floor: numFloor,
            type,
            status,
            notes: notes.trim(),
            cleaningStartedAt: null
        });

        onClose();
    };

    return (
        <div 
            role="dialog" 
            aria-modal="true" 
            aria-labelledby="add-room-title"
            className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-shell-950/85 p-4 backdrop-blur-sm"
            onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
        >
            <div className="animate-scaleIn w-full max-w-md space-y-4 rounded-xl border border-fg/[0.08] bg-shell-850 p-6 shadow-rail">
                <div className="flex justify-between items-center gap-3 border-b border-fg/[0.07] pb-3">
                    <div className="flex items-center gap-2.5">
                        <div className="w-10 h-10 rounded-lg bg-fg/[0.06] border border-fg/[0.08] text-brand-300 flex items-center justify-center text-lg">
                            <i className="fa-solid fa-plus"></i>
                        </div>
                        <div>
                            <h3 id="add-room-title" className="font-display text-[21px] leading-none text-fg">Add Room to Inventory</h3>
                            <p className="mt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-fg-subtle">3101 Sage Rd Room Catalog</p>
                        </div>
                    </div>
                    <button 
                        type="button"
                        onClick={onClose} 
                        aria-label="Close add room dialog"
                        className="flex h-8 w-8 flex-shrink-0 cursor-pointer items-center justify-center rounded-md text-fg-muted transition hover:bg-fg/[0.07] hover:text-fg"
                    >
                        <i className="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
                    {error && (
                        <div className="rounded-md border border-rose-400/30 bg-rose-500/10 p-2.5 text-[11px] font-semibold text-rose-200 flex items-center gap-2">
                            <i className="fa-solid fa-triangle-exclamation"></i>
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label htmlFor="add-room-suite" className={LABEL}>
                                Room #
                            </label>
                            <input 
                                id="add-room-suite"
                                type="text"
                                inputMode="numeric"
                                maxLength={5}
                                placeholder="e.g. 106"
                                value={roomId}
                                onChange={handleRoomIdChange}
                                className={`${FIELD} text-sm`}
                                autoFocus
                            />
                        </div>
                        <div>
                            <label htmlFor="add-room-floor" className={LABEL}>
                                Floor
                            </label>
                            <select 
                                id="add-room-floor"
                                value={floor}
                                onChange={(e) => setFloor(e.target.value)}
                                className={FIELD}
                            >
                                <option value="" disabled>Select floor</option>
                                {floorOptions.map((option) => (
                                    <option key={option} value={option}>Floor {option}</option>
                                ))}
                            </select>
                        </div>
                    </div>

                    <div>
                        <label htmlFor="add-room-type" className={LABEL}>
                            Bed Layout / Room Category
                        </label>
                        <select 
                            id="add-room-type"
                            value={type}
                            onChange={(e) => setType(e.target.value)}
                            className={FIELD}
                        >
                            <option value="" disabled>Select suite type</option>
                            <option value="2 Queen Beds">2 Queen Beds (Kitchenette Suite)</option>
                            <option value="Queen Bed">Queen Bed (Studio Suite)</option>
                            <option value="Full bed with Twin">Full bed with Twin (Family Suite)</option>
                            <option value="King Suite">King Suite (Executive)</option>
                        </select>
                    </div>

                    <div>
                        <label htmlFor="add-room-status" className={LABEL}>
                            Initial Turnover Status
                        </label>
                        <select 
                            id="add-room-status"
                            value={status}
                            onChange={(e) => setStatus(e.target.value)}
                            className={FIELD}
                        >
                            <option value="" disabled>Select current status</option>
                            <option value="clean">Clean (Ready for Check-In)</option>
                            <option value="dirty">Dirty (Turnover Needed)</option>
                            <option value="occupied">Occupied</option>
                            <option value="maintenance">Maintenance</option>
                            <option value="dnd">DND (Do Not Disturb)</option>
                        </select>
                    </div>

                    <div>
                        <label htmlFor="add-room-notes" className={LABEL}>
                            Notes / Assigned Handyman (Optional)
                        </label>
                        <input 
                            id="add-room-notes"
                            type="text"
                            placeholder="e.g. VIP arrival, Extra pillows, etc."
                            value={notes}
                            onChange={(e) => setNotes(e.target.value)}
                            className={`${FIELD} font-medium`}
                        />
                    </div>

                    <div className="flex justify-end gap-2 pt-3 border-t border-fg/[0.07]">
                        <button 
                            type="button" 
                            onClick={onClose} 
                            className="cursor-pointer rounded-md px-3.5 py-2 text-[11px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg"
                        >
                            Cancel
                        </button>
                        <button 
                            type="submit" 
                            className="flex cursor-pointer items-center gap-1.5 rounded-md bg-brand-600 px-5 py-2 text-[11px] font-semibold text-white shadow-sm transition hover:bg-brand-500 active:scale-[0.98]"
                        >
                            <i className="fa-solid fa-plus"></i>
                            <span>Add Room</span>
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}
