import React, { useEffect, useRef } from 'react';
import { PROPERTIES } from '../constants/properties';

export default function FilterControls({
    currentFloor,
    setFloor,
    floors,
    currentWing,
    setWing,
    wings,
    currentProperty = 'ALL',
    setProperty,
    propertyCounts,
    currentStatusFilter,
    resetFilters,
    onWalkInMatch,
    onOpenAddRoom,
    onOpenQuickCheckIn,
    rooms,
    searchQuery,
    onSearch,
    roomLayout,
    onRoomLayout,
    currentLang,
    dict
}) {
    const spanish = currentLang === 'es';
    const searchLabel = dict.searchPlaceholder;
    const layouts = [
        ['table', spanish ? 'Tabla' : 'Table', 'fa-list'],
        ['cards', spanish ? 'Tarjetas' : 'Cards', 'fa-table-cells-large'],
        ['board', spanish ? 'Tablero' : 'Board', 'fa-border-all']
    ];
    const statusLabel = currentStatusFilter === 'ALL' ? '' : (dict[currentStatusFilter] || currentStatusFilter);

    // "/" jumps to search from anywhere on the desk, like most ops tools.
    const searchRef = useRef(null);
    useEffect(() => {
        const onKey = (event) => {
            if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey) return;
            const tag = event.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || event.target?.isContentEditable) return;
            if (document.querySelector('[role="dialog"]')) return;
            event.preventDefault();
            searchRef.current?.focus();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    return (
        <section className="shell-panel px-3 py-3 sm:px-4" aria-label="Suite filters">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-fg/10 pb-3">
                <div className="relative min-w-0 basis-full sm:max-w-lg sm:flex-1">
                    <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-fg-muted" aria-hidden="true"></i>
                    <input ref={searchRef} type="search" aria-label={searchLabel} placeholder={searchLabel}
                        aria-keyshortcuts="/"
                        value={searchQuery} onChange={event => onSearch(event.target.value)}
                        onKeyDown={event => { if (event.key === 'Escape' && searchQuery) onSearch(''); }}
                        className="min-h-11 w-full scroll-mt-32 rounded-lg border border-fg/15 bg-fg/[0.035] py-2 pl-9 pr-9 text-sm text-fg placeholder:text-fg-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500" />
                    {!searchQuery && (
                        <kbd aria-hidden="true" className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-fg/15 bg-fg/[0.04] px-1.5 text-[10px] font-semibold text-fg-subtle sm:block">/</kbd>
                    )}
                </div>
                <div role="group" aria-label={spanish ? 'Vista de habitaciones' : 'Room view'} className="flex w-full overflow-hidden rounded-lg border border-fg/15 sm:w-auto">
                    {layouts.map(([value, label, icon]) => (
                        <button key={value} type="button" aria-pressed={roomLayout === value}
                            onClick={() => onRoomLayout(value)}
                            className={`flex min-h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-brand-500 ${roomLayout === value ? 'bg-brand-600 text-white' : 'bg-shell-850 text-fg-muted hover:text-fg'}`}>
                            <i className={`fa-solid ${icon} text-[10px]`} aria-hidden="true"></i>
                            {label}
                        </button>
                    ))}
                </div>
            </div>
            {setProperty && propertyCounts && propertyCounts.sage > 0 && propertyCounts.oyo > 0 && (
                <div role="group" aria-label={spanish ? 'Propiedad' : 'Property'} className="mb-3 flex w-full flex-wrap gap-1 rounded-lg bg-fg/[0.05] p-1 sm:w-auto sm:inline-flex">
                    {[{ id: 'ALL', label: spanish ? 'Ambas propiedades' : 'Both properties', count: propertyCounts.sage + propertyCounts.oyo },
                      ...PROPERTIES.map(p => ({ id: p.id, label: spanish ? p.label.es : p.label.en, count: propertyCounts[p.id] }))
                    ].map(option => {
                        const active = currentProperty === option.id;
                        return (
                            <button key={option.id} type="button" aria-pressed={active}
                                onClick={() => setProperty(option.id)}
                                className={`min-h-10 flex-1 cursor-pointer rounded-md px-3 py-1.5 text-[11.5px] font-semibold transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500 sm:flex-none ${active ? 'bg-brand-600 text-white' : 'text-fg-muted hover:bg-fg/[0.06] hover:text-fg'}`}>
                                {option.label} <span className="tabular-nums opacity-80">({option.count})</span>
                            </button>
                        );
                    })}
                </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
                <div className="flex max-w-full flex-wrap items-center gap-1 rounded-lg bg-fg/[0.05] p-1" role="group" aria-label={dict.houseFloorSelect}>
                    {['ALL', ...floors].map((floor) => {
                        const isActive = currentFloor === floor;
                        const count = floor === 'ALL' ? rooms.length : rooms.filter(room => String(room.floor) === String(floor)).length;
                        return (
                            <button
                                key={floor}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() => setFloor(floor)}
                                className={`min-h-10 cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1.5 text-[11.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70 ${
                                    isActive ? 'bg-brand-600 text-white' : 'text-fg-muted hover:bg-fg/[0.06] hover:text-fg'
                                }`}
                            >
                                {floor === 'ALL' ? dict.allFloors : `${dict.floorLabel} ${floor}`} <span className="tabular-nums">({count})</span>
                            </button>
                        );
                    })}
                </div>

                {wings.length > 0 && (
                    <select
                        value={currentWing}
                        onChange={(event) => setWing(event.target.value)}
                        aria-label={dict.allWings}
                        className="min-h-10 max-w-full cursor-pointer rounded-lg border border-fg/[0.08] bg-shell-850 px-2.5 py-2 text-[11.5px] font-semibold text-fg-3 focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    >
                        <option value="ALL">{dict.allWings}</option>
                        {wings.map((wing) => (
                            <option key={wing} value={wing}>{wing}</option>
                        ))}
                    </select>
                )}

                {statusLabel && (
                    <span className="flex items-center gap-1.5 rounded-lg border border-fg/10 bg-fg/[0.05] px-2 py-1.5 text-[11px] font-semibold text-fg-2">
                        <i className="fa-solid fa-filter text-[9px] text-brand-400" aria-hidden="true"></i>
                        {statusLabel}
                    </span>
                )}

                {(searchQuery || currentFloor !== 'ALL' || currentWing !== 'ALL' || currentStatusFilter !== 'ALL') && (
                    <button type="button" onClick={resetFilters}
                        className="min-h-10 rounded-lg px-2 text-xs font-bold text-fg-muted hover:bg-fg/[0.06] focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500">
                        {dict.clearFilters}
                    </button>
                )}

                <button
                    type="button"
                    onClick={onWalkInMatch}
                    className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-[11.5px] font-bold text-emerald-300 transition hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
                >
                    <i className="fa-solid fa-key text-[11px]" aria-hidden="true"></i>
                    {dict.walkInReady}
                </button>

                <div className="ml-auto flex items-center gap-1.5">
                    {onOpenQuickCheckIn && (
                        <button
                            type="button"
                            onClick={onOpenQuickCheckIn}
                            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-[11.5px] font-bold text-white transition hover:bg-emerald-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                        >
                            <i className="fa-solid fa-id-card text-[11px]" aria-hidden="true"></i>
                            {dict.quickCheckInBtn}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={onOpenAddRoom}
                        className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-[11.5px] font-bold text-white transition hover:bg-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                    >
                        <i className="fa-solid fa-plus text-[11px]" aria-hidden="true"></i>
                        {dict.addRoomBtn}
                    </button>
                </div>
            </div>
        </section>
    );
}
