import React from 'react';

export default function FilterControls({
    currentFloor,
    setFloor,
    floors,
    currentWing,
    setWing,
    wings,
    currentStatusFilter,
    resetFilters,
    onWalkInMatch,
    onOpenAddRoom,
    onResetDemo,
    dict
}) {
    return (
        <section className="shell-panel px-3 py-2.5" aria-label="Suite filters">
            <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-lg bg-black/25 p-1" role="group" aria-label={dict.houseFloorSelect}>
                    {['ALL', ...floors].map((floor) => {
                        const isActive = currentFloor === floor;
                        return (
                            <button
                                key={floor}
                                type="button"
                                aria-pressed={isActive}
                                onClick={() => setFloor(floor)}
                                className={`cursor-pointer whitespace-nowrap rounded-md px-2.5 py-1.5 text-[11.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70 ${
                                    isActive ? 'bg-brand-600 text-white' : 'text-slate-400 hover:bg-white/[0.06] hover:text-white'
                                }`}
                            >
                                {floor === 'ALL' ? dict.allFloors : `${dict.floorLabel} ${floor}`}
                            </button>
                        );
                    })}
                </div>

                {wings.length > 0 && (
                    <select
                        value={currentWing}
                        onChange={(event) => setWing(event.target.value)}
                        aria-label={dict.allWings}
                        className="cursor-pointer rounded-lg border border-white/[0.08] bg-shell-850 px-2.5 py-2 text-[11.5px] font-semibold text-slate-300 focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                    >
                        <option value="ALL">{dict.allWings}</option>
                        {wings.map((wing) => (
                            <option key={wing} value={wing}>{wing}</option>
                        ))}
                    </select>
                )}

                {currentStatusFilter !== 'ALL' && (
                    <span className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-1.5 text-[10.5px] font-semibold text-slate-200">
                        <i className="fa-solid fa-filter text-[9px] text-brand-400" aria-hidden="true"></i>
                        {currentStatusFilter}
                        <button
                            type="button"
                            onClick={resetFilters}
                            aria-label={dict.clearFilters}
                            className="cursor-pointer rounded p-0.5 text-slate-400 transition hover:text-white"
                        >
                            <i className="fa-solid fa-xmark text-[10px]" aria-hidden="true"></i>
                        </button>
                    </span>
                )}

                <button
                    type="button"
                    onClick={onWalkInMatch}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 text-[11.5px] font-bold text-emerald-300 transition hover:bg-emerald-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/70"
                >
                    <i className="fa-solid fa-key text-[11px]" aria-hidden="true"></i>
                    {dict.walkInReady}
                </button>

                <div className="ml-auto flex items-center gap-1.5">
                    <button
                        type="button"
                        onClick={onResetDemo}
                        aria-label={dict.resetModel}
                        title={dict.resetModel}
                        className="cursor-pointer rounded-lg border border-white/[0.08] bg-white/[0.03] p-2 text-slate-400 transition hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                    >
                        <i className="fa-solid fa-rotate-left text-[11px]" aria-hidden="true"></i>
                    </button>
                    <button
                        type="button"
                        onClick={onOpenAddRoom}
                        className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-600 px-3 py-2 text-[11.5px] font-bold text-white transition hover:bg-brand-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400"
                    >
                        <i className="fa-solid fa-plus text-[11px]" aria-hidden="true"></i>
                        {dict.addRoomBtn}
                    </button>
                </div>
            </div>
        </section>
    );
}
