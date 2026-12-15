import React, { Suspense, lazy, useState } from 'react';
import { propertyOf } from '../constants/properties';

// PROPERTY MAP
// The whole site on one panel: the 32 Sage Rd suites in the three sections the
// desk works them, and the garage rooms floor by floor. Tiles read like the
// board (colour = housekeeping state) and open the suite's details.
const STATUS = {
    clean: { label: 'Clean / Ready', dot: 'bg-emerald-500', tile: 'border-emerald-500/45 bg-emerald-500/[0.12] text-emerald-800' },
    cleaning: { label: 'In progress', dot: 'bg-amber-500', tile: 'border-amber-500/45 bg-amber-500/[0.14] text-amber-800' },
    dirty: { label: 'Dirty', dot: 'bg-rose-500', tile: 'border-rose-500/45 bg-rose-500/[0.12] text-rose-800' },
    occupied: { label: 'Occupied', dot: 'bg-sky-500', tile: 'border-sky-500/45 bg-sky-500/[0.12] text-sky-800' },
    dnd: { label: 'DND', dot: 'bg-violet-500', tile: 'border-violet-500/45 bg-violet-500/[0.12] text-violet-800' },
    maintenance: { label: 'Maintenance', dot: 'bg-violet-500', tile: 'border-violet-500/45 bg-violet-500/[0.12] text-violet-800' }
};

// three.js only loads when someone opens the 3D view
const PropertyMap3D = lazy(() => import('./PropertyMap3D'));

const ORDER = ['clean', 'cleaning', 'dirty', 'occupied', 'dnd', 'maintenance'];

function groupByWing(rooms) {
    const groups = new Map();
    rooms.forEach(room => {
        const key = room.wing || `Floor ${room.floor}`;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(room);
    });
    return [...groups.entries()]
        .map(([label, list]) => ({ label, list: list.slice().sort((a, b) => a.id - b.id) }))
        .sort((a, b) => Number((a.label.match(/\d+/) || [Number.MAX_SAFE_INTEGER])[0]) - Number((b.label.match(/\d+/) || [Number.MAX_SAFE_INTEGER])[0]));
}

function SuiteTile({ room, onOpenRoom }) {
    const theme = STATUS[room.status] || STATUS.dirty;
    return (
        <button
            type="button"
            onClick={() => onOpenRoom(room.id)}
            title={`Suite ${room.id} · ${room.type} · ${theme.label}${room.notes ? ` · ${room.notes}` : ''}`}
            className={`flex h-11 min-w-0 cursor-pointer flex-col items-center justify-center rounded-md border font-mono text-[12px] font-bold tabular-nums transition hover:brightness-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 ${theme.tile}`}
        >
            {room.id}
        </button>
    );
}

export default function PropertyMapModal({ isOpen, onClose, rooms = [], onOpenRoom, demo = false }) {
    const [mode, setMode] = useState(() => {
        try { return localStorage.getItem('roomsync.propertyMap.mode') || 'grid'; } catch { return 'grid'; }
    });
    if (!isOpen) return null;

    const chooseMode = (next) => {
        setMode(next);
        try { localStorage.setItem('roomsync.propertyMap.mode', next); } catch { /* view preference only */ }
    };
    const statusLabels = Object.fromEntries(Object.entries(STATUS).map(([key, s]) => [key, s.label]));

    const sage = groupByWing(rooms.filter(room => propertyOf(room) === 'sage'));
    const garage = groupByWing(rooms.filter(room => propertyOf(room) === 'oyo'));

    const openSuite = (roomId) => {
        onClose();
        onOpenRoom(roomId);
    };

    return (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="property-map-title"
                className={`max-h-[92vh] w-full ${mode === '3d' ? 'max-w-6xl' : 'max-w-4xl'} overflow-y-auto rounded-t-2xl border border-fg/10 bg-shell-850 p-5 shadow-2xl sm:rounded-2xl`}
            >
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-fg-subtle">3101 Sage Rd campus · garage</p>
                        <h2 id="property-map-title" className="mt-0.5 text-[20px] font-extrabold tracking-tight text-fg">Property Map</h2>
                        {demo && <p className="mt-0.5 text-[10.5px] font-semibold text-amber-700">Sample data — not the imported room list</p>}
                    </div>
                    <div className="ml-auto flex overflow-hidden rounded-lg border border-fg/10" role="group" aria-label="Map view">
                        {[['grid', 'Grid', 'fa-table-cells'], ['3d', '3D', 'fa-cube']].map(([key, label, icon]) => (
                            <button
                                key={key}
                                type="button"
                                aria-pressed={mode === key}
                                onClick={() => chooseMode(key)}
                                className={`flex h-9 cursor-pointer items-center gap-1.5 px-3 text-[11.5px] font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/60 ${mode === key ? 'bg-brand-500 text-white' : 'text-fg-muted hover:text-fg'}`}
                            >
                                <i className={`fa-solid ${icon} text-[11px]`} aria-hidden="true"></i>{label}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close property map"
                        className="flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-fg/10 text-fg-muted transition hover:text-fg"
                    >
                        <i className="fa-solid fa-xmark text-[13px]" aria-hidden="true"></i>
                    </button>
                </div>

                <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1.5">
                    {ORDER.map(key => (
                        <span key={key} className="flex items-center gap-1.5 text-[10.5px] font-semibold text-fg-muted">
                            <span className={`h-2 w-2 rounded-full ${STATUS[key].dot}`} aria-hidden="true"></span>
                            {STATUS[key].label}
                        </span>
                    ))}
                </div>

                {mode === '3d' ? (
                    <div className="mt-4">
                        <Suspense fallback={<div className="flex h-[60vh] min-h-[340px] items-center justify-center rounded-xl border border-fg/10 text-[12px] text-fg-muted">Loading 3D map…</div>}>
                            <PropertyMap3D rooms={rooms} onOpenRoom={openSuite} statusLabels={statusLabels} />
                        </Suspense>
                    </div>
                ) : (
                <div className="mt-4 grid gap-4 lg:grid-cols-2">
                    <section aria-label="Sage Rd suites">
                        <h3 className="text-[12px] font-bold uppercase tracking-[0.12em] text-fg-muted">Sage Rd suites</h3>
                        <div className="mt-2 space-y-2.5">
                            {sage.map(wing => (
                                <div key={wing.label}>
                                    <p className="mb-1 text-[10.5px] font-bold text-fg-subtle">{wing.label}</p>
                                    <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-8">
                                        {wing.list.map(room => <SuiteTile key={room.id} room={room} onOpenRoom={openSuite} />)}
                                    </div>
                                </div>
                            ))}
                            {sage.length === 0 && <p className="text-[11px] text-fg-muted">No Sage Rd suites on the board.</p>}
                        </div>
                    </section>

                    <section aria-label="Garage rooms">
                        <h3 className="text-[12px] font-bold uppercase tracking-[0.12em] text-fg-muted">Garage · OYO rooms</h3>
                        <div className="mt-2 space-y-2.5">
                            {garage.map(floor => (
                                <div key={floor.label}>
                                    <p className="mb-1 text-[10.5px] font-bold text-fg-subtle">{floor.label}</p>
                                    <div className="grid grid-cols-5 gap-1.5 sm:grid-cols-10">
                                        {floor.list.map(room => <SuiteTile key={room.id} room={room} onOpenRoom={openSuite} />)}
                                    </div>
                                </div>
                            ))}
                            {garage.length === 0 && <p className="text-[11px] text-fg-muted">No garage rooms on the board.</p>}
                        </div>
                    </section>
                </div>
                )}
            </div>
        </div>
    );
}
