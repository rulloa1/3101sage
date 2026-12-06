import React, { useState, useMemo } from 'react';
import { i18n } from '../constants/i18n';
import { PROPERTY, LOCATION_LINE, BRAND } from '../constants/brand';
import { todayCheckouts } from '../services/checkoutService';
import hotelNightExterior from '../assets/hotel-night-exterior.jpg';
import hotelSuite from '../assets/hotel-suite.jpg';

const DEFAULT_STAFF = {
    101: 'Maria S.', 102: 'David K.', 103: 'John D.', 104: 'Unassigned', 105: 'Sarah P.',
    106: 'Jane D.', 107: 'John D.', 108: 'Sarah P.', 109: 'Maria S.', 110: 'David K.',
    111: 'John D.', 112: 'Jane D.', 113: 'Sarah P.', 114: 'Maria S.', 115: 'David K.',
    201: 'John D.', 202: 'Sarah P.', 203: 'Jane D.', 204: 'Maria S.', 205: 'David K.',
    206: 'John D.', 207: 'Sarah P.', 208: 'Jane D.', 209: 'Maria S.', 210: 'David K.',
    211: 'John D.', 212: 'Sarah P.', 213: 'Jane D.', 214: 'Maria S.', 215: 'David K.'
};

const STAFF_POOL = ['Maria S.', 'David K.', 'John D.', 'Sarah P.', 'Jane D.'];

// Same status → color mapping used by DeskView/StatsBar, so a room reads the
// same way no matter which operational view you're looking at it from.
const STATUS_THEME = {
    dirty: { border: 'border-rose-500/45', ring: 'hover:border-rose-400/70', dot: 'bg-rose-400', text: 'text-rose-300', chip: 'border-rose-500/50 bg-rose-600/20' },
    cleaning: { border: 'border-amber-500/45', ring: 'hover:border-amber-400/70', dot: 'bg-amber-400', text: 'text-amber-300', chip: 'border-amber-500/50 bg-amber-500/20' },
    clean: { border: 'border-emerald-500/45', ring: 'hover:border-emerald-400/70', dot: 'bg-emerald-400', text: 'text-emerald-300', chip: 'border-emerald-500/50 bg-emerald-500/20' },
    occupied: { border: 'border-blue-500/45', ring: 'hover:border-blue-400/70', dot: 'bg-blue-400', text: 'text-blue-300', chip: 'border-blue-500/50 bg-blue-500/20' },
    dnd: { border: 'border-purple-500/45', ring: 'hover:border-purple-400/70', dot: 'bg-purple-400', text: 'text-purple-300', chip: 'border-purple-500/50 bg-purple-500/20' },
    maintenance: { border: 'border-orange-500/45', ring: 'hover:border-orange-400/70', dot: 'bg-orange-400', text: 'text-orange-300', chip: 'border-orange-500/50 bg-orange-500/20' }
};

const BADGE_ICON = {
    dirty: 'fa-broom', cleaning: 'fa-stopwatch', clean: 'fa-check', dnd: 'fa-moon', maintenance: 'fa-wrench', occupied: 'fa-user'
};

const BADGE_LABEL_KEY = {
    dirty: 'hkBadgeDirty', cleaning: 'hkBadgeCleaning', clean: 'hkBadgeReady', dnd: 'hkBadgeDnd', maintenance: 'hkBadgeMaintenance', occupied: 'hkBadgeOccupied'
};

export default function HousekeepingView({
    rooms,
    currentLang = 'en',
    onChangeStatus,
    onOpenQc,
    onOpenEdit,
    onCheckout,
    checkoutLog = [],
    searchFilter = ''
}) {
    const dict = i18n[currentLang] || i18n.en;

    const [selectedFloor, setSelectedFloor] = useState('ALL');
    const [selectedWing, setSelectedWing] = useState('ALL');
    const [priorityFilter, setPriorityFilter] = useState('priority');
    const [viewMode, setViewMode] = useState('grid');
    const [feedbackToast, setFeedbackToast] = useState(null);

    const [staffMap, setStaffMap] = useState(() => {
        try {
            const saved = localStorage.getItem('sage_staff_assignments');
            return saved ? JSON.parse(saved) : DEFAULT_STAFF;
        } catch (e) {
            return DEFAULT_STAFF;
        }
    });

    const triggerToast = (msg) => {
        setFeedbackToast(msg);
        setTimeout(() => setFeedbackToast(null), 2400);
    };

    const staffFor = (roomId) => staffMap[roomId] || 'Unassigned';
    const displayStaff = (name) => (name === 'Unassigned' ? dict.hkUnassigned : name);

    // Real-time counts — every number on this page is derived from the
    // actual room/checkout data, never a static placeholder.
    const totalCount = rooms.length;
    const dirtyCount = rooms.filter(r => r.status === 'dirty').length;
    const cleaningCount = rooms.filter(r => r.status === 'cleaning').length;
    const cleanCount = rooms.filter(r => r.status === 'clean').length;
    const dndCount = rooms.filter(r => r.status === 'dnd').length;
    const maintenanceCount = rooms.filter(r => r.status === 'maintenance').length;

    const assignedCount = rooms.filter(r => staffFor(r.id) !== 'Unassigned').length;
    const staffOnDuty = useMemo(
        () => new Set(rooms.map(r => staffFor(r.id)).filter(s => s !== 'Unassigned')).size,
        [rooms, staffMap]
    );
    const staffOccupancyPct = totalCount > 0 ? Math.round((assignedCount / totalCount) * 100) : 0;
    const shiftProgressPct = totalCount > 0 ? Math.round((cleanCount / totalCount) * 100) : 0;
    const checkoutsToday = todayCheckouts(checkoutLog).length;

    // Wings come from the room list itself, so the filter can never offer a
    // section this property doesn't have.
    const wings = useMemo(
        () => [...new Set(rooms.map(r => r.wing).filter(Boolean))]
            .sort((a, b) => a.localeCompare(b, undefined, { numeric: true })),
        [rooms]
    );
    const activeWing = wings.includes(selectedWing) ? selectedWing : 'ALL';

    const filteredRooms = useMemo(() => {
        let list = rooms.filter(r => {
            const matchFloor = selectedFloor === 'ALL' || String(r.floor) === String(selectedFloor);
            const matchWing = activeWing === 'ALL' || r.wing === activeWing;
            const q = searchFilter.trim().toLowerCase();
            const staff = staffFor(r.id).toLowerCase();
            const matchSearch = !q ||
                String(r.id).includes(q) ||
                r.type.toLowerCase().includes(q) ||
                staff.includes(q) ||
                (r.notes && r.notes.toLowerCase().includes(q));

            return matchFloor && matchWing && matchSearch;
        });

        if (priorityFilter === 'dirty' || priorityFilter === 'cleaning' || priorityFilter === 'clean') {
            list = list.filter(r => r.status === priorityFilter);
        } else if (priorityFilter === 'priority') {
            const order = { cleaning: 0, dirty: 1, maintenance: 2, dnd: 3, occupied: 4, clean: 5 };
            list = [...list].sort((a, b) => (order[a.status] ?? 9) - (order[b.status] ?? 9));
        }

        return list;
    }, [rooms, selectedFloor, activeWing, priorityFilter, searchFilter, staffMap]);

    const persistStaffMap = (next) => {
        setStaffMap(next);
        try {
            localStorage.setItem('sage_staff_assignments', JSON.stringify(next));
        } catch (e) {}
    };

    const handleAssignAllStaff = () => {
        const next = { ...staffMap };
        let idx = 0;
        rooms.forEach(r => {
            if (staffFor(r.id) === 'Unassigned') {
                next[r.id] = STAFF_POOL[idx % STAFF_POOL.length];
                idx++;
            }
        });
        persistStaffMap(next);
        triggerToast(dict.hkAssignAllToast);
    };

    const handleCycleStaff = (roomId, e) => {
        e.stopPropagation();
        const current = staffFor(roomId);
        const currentIndex = STAFF_POOL.indexOf(current);
        const nextStaff = currentIndex === -1
            ? STAFF_POOL[0]
            : (currentIndex === STAFF_POOL.length - 1 ? 'Unassigned' : STAFF_POOL[currentIndex + 1]);

        persistStaffMap({ ...staffMap, [roomId]: nextStaff });
        triggerToast(`${dict.suiteLabel} ${roomId} ${dict.hkReassignedToast} ${displayStaff(nextStaff)}`);
    };

    // A room is flagged only when staff themselves tagged it (via the VIP /
    // Late Checkout note chips in the room editor) — never an invented value.
    const isHighPriority = (room) => room.status === 'dirty' && /VIP|Late Checkout/i.test(room.notes || '');

    const renderStatusBadge = (room) => {
        const theme = STATUS_THEME[room.status] || STATUS_THEME.occupied;
        return (
            <div className="flex items-center gap-1.5">
                <span className={`flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-bold ${theme.chip} ${theme.text}`}>
                    <i className={`fa-solid ${BADGE_ICON[room.status] || 'fa-user'} text-[10px]`}></i>
                    {dict[BADGE_LABEL_KEY[room.status]] || dict[BADGE_LABEL_KEY.occupied]}
                </span>
                {isHighPriority(room) && (
                    <span className="flex items-center gap-1 rounded-full bg-rose-600 px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wide text-white shadow-sm">
                        <i className="fa-solid fa-triangle-exclamation text-[8px]"></i> {dict.hkHighPriority}
                    </span>
                )}
            </div>
        );
    };

    // Purely status-driven — every room in the same status behaves the same
    // way, and "ready" only ever happens through the mandatory QC modal.
    const renderActionButton = (room) => {
        const baseBtn = 'flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border min-h-[44px] py-2.5 text-center text-sm font-semibold transition active:scale-[0.98]';

        if (room.status === 'dirty') {
            return (
                <button
                    type="button"
                    onClick={() => onChangeStatus(room.id, 'cleaning')}
                    className={`${baseBtn} border-fg/10 bg-fg/[0.04] text-fg-2 hover:border-amber-400/40 hover:bg-amber-500/10 hover:text-fg`}
                >
                    <i className="fa-solid fa-play text-[10px] text-amber-400"></i>
                    <span>{dict.hkActionStartCleaning}</span>
                </button>
            );
        }

        if (room.status === 'cleaning') {
            return (
                <button
                    type="button"
                    onClick={() => onOpenQc?.(room.id)}
                    className={`${baseBtn} border-amber-500/40 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25`}
                    title="Opens the mandatory 3-point QC inspection before this room can be marked ready"
                >
                    <i className="fa-solid fa-clipboard-check text-[10px]"></i>
                    <span>{dict.hkActionRequestInspect}</span>
                </button>
            );
        }

        if (room.status === 'dnd') {
            return (
                <button
                    type="button"
                    onClick={() => triggerToast(`${dict.suiteLabel} ${room.id} ${dict.hkSnoozedToast}`)}
                    className={`${baseBtn} border-purple-500/30 bg-purple-500/10 text-purple-300 hover:bg-purple-500/20`}
                >
                    <i className="fa-solid fa-clock text-[10px]"></i>
                    <span>{dict.hkActionSnooze}</span>
                </button>
            );
        }

        // clean, occupied, maintenance: nothing housekeeping-specific to do —
        // just open the shared room editor.
        return (
            <button
                type="button"
                onClick={() => onOpenEdit?.(room.id)}
                className={`${baseBtn} border-fg/10 bg-fg/[0.04] text-fg-3 hover:bg-fg/[0.08] hover:text-fg`}
            >
                <i className="fa-solid fa-sliders text-[10px]"></i>
                <span>{dict.hkActionViewDetails}</span>
            </button>
        );
    };

    return (
        <div className="space-y-4 text-fg-2">
            {feedbackToast && (
                <div className="fixed top-16 right-6 z-50 animate-fadeIn rounded-lg border border-brand-500/40 bg-shell-850 px-4 py-2.5 text-xs font-semibold text-fg-2 shadow-xl backdrop-blur-md">
                    <i className="fa-solid fa-circle-check mr-2 text-emerald-400"></i>
                    {feedbackToast}
                </div>
            )}

            {/* HERO BANNER — a night photo, so it stays dark in both themes */}
            <div className="theme-dark-scope relative hidden overflow-hidden rounded-xl border border-fg/10 shadow-xl sm:block">
                <div
                    className="absolute inset-0 bg-cover bg-center filter brightness-[0.7] contrast-[1.1]"
                    style={{ backgroundImage: `url(${hotelNightExterior})` }}
                ></div>
                <div className="absolute inset-0 bg-gradient-to-r from-shell-950 via-shell-950/85 to-transparent"></div>

                <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 p-5 sm:p-7">
                    <div>
                        <span className="font-display text-2xl font-bold tracking-tight text-fg sm:text-3xl">
                            RoomSync Pro<sup className="text-xs font-sans text-fg-muted">™</sup>
                        </span>
                        <h1 className="mt-1 font-display text-2xl font-bold text-fg sm:text-3xl">
                            {dict.hkTitle}
                        </h1>
                        <p className="mt-1 text-xs font-medium text-fg-3 sm:text-sm">
                            {dict.hkSubtitle}
                        </p>
                    </div>

                    <div className="flex items-center gap-3 rounded-xl border border-fg/15 bg-black/40 px-4 py-3 backdrop-blur-md">
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-600 shadow-lg shadow-brand-600/30">
                            <span className="font-black text-sm tracking-wider text-fg">{BRAND.initials}</span>
                        </div>
                        <div>
                            <div className="text-[10px] font-semibold uppercase tracking-wider text-fg-muted">
                                {BRAND.tag}
                            </div>
                            <div className="text-xs font-bold text-fg">{PROPERTY.shortName}</div>
                            <div className="text-[10.5px] font-medium text-fg-muted">{LOCATION_LINE}</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* SHIFT PROGRESS & METRICS */}
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-fg/[0.07] bg-shell-850 p-4 shadow-lg sm:grid-cols-12 sm:items-center">
                <div className="flex items-center gap-4 sm:col-span-5">
                    <div className="relative flex h-16 w-16 flex-shrink-0 items-center justify-center">
                        <svg className="h-16 w-16 -rotate-90 transform" viewBox="0 0 72 72">
                            <circle cx="36" cy="36" r="30" stroke="rgba(255,255,255,0.08)" strokeWidth="6" fill="transparent" />
                            <circle
                                cx="36" cy="36" r="30" stroke="#10b981" strokeWidth="6"
                                strokeDasharray={188.5}
                                strokeDashoffset={188.5 - (188.5 * shiftProgressPct) / 100}
                                strokeLinecap="round" fill="transparent"
                                className="transition-all duration-700 ease-out"
                            />
                        </svg>
                        <span className="absolute font-display text-base font-bold text-fg">{shiftProgressPct}%</span>
                    </div>
                    <div>
                        <div className="font-display text-base font-bold text-fg">{dict.hkShiftProgress}</div>
                        <p className="text-xs text-fg-muted">
                            <strong className="text-fg">{cleanCount} / {totalCount}</strong> {dict.hkRoomsServiced}
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:col-span-7 sm:justify-end">
                    {[
                        { icon: 'fa-bed', value: totalCount, label: dict.hkTotalRooms, tone: 'border-fg/5 bg-fg/[0.03] text-fg' },
                        { icon: 'fa-broom', value: dirtyCount, label: dict.hkDirty, tone: 'border-rose-500/20 bg-rose-500/10 text-rose-400' },
                        { icon: 'fa-cart-flatbed-suitcase', value: cleaningCount, label: dict.hkCleaning, tone: 'border-amber-500/20 bg-amber-500/10 text-amber-400' },
                        { icon: 'fa-circle-check', value: cleanCount, label: dict.hkReady, tone: 'border-emerald-500/20 bg-emerald-500/10 text-emerald-400' },
                        { icon: 'fa-moon', value: dndCount, label: dict.hkDnd, tone: 'border-purple-500/20 bg-purple-500/10 text-purple-400' }
                    ].map((stat) => (
                        <div key={stat.label} className={`flex items-center gap-2 rounded-xl border px-3 py-2 ${stat.tone}`}>
                            <i className={`fa-solid ${stat.icon} text-sm`}></i>
                            <div>
                                <div className="font-display text-lg font-bold leading-none text-fg">{stat.value}</div>
                                <div className="text-xs text-fg-muted">{stat.label}</div>
                            </div>
                        </div>
                    ))}
                </div>
            </div>

            {/* FILTER TOOLBAR */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-fg/[0.07] bg-shell-850 p-3 shadow-lg">
                <div className="flex items-center gap-1.5 rounded-xl border border-fg/[0.05] bg-shell-900 p-1">
                    {[
                        { key: 'ALL', label: dict.hkAllFloors },
                        { key: '1', label: `${dict.hkFloor} 1` },
                        { key: '2', label: `${dict.hkFloor} 2` }
                    ].map((f) => (
                        <button
                            key={f.key}
                            type="button"
                            onClick={() => setSelectedFloor(f.key)}
                            className={`min-h-[44px] cursor-pointer rounded-lg px-3.5 py-2 text-sm font-bold transition sm:min-h-0 sm:py-1.5 sm:text-xs ${
                                selectedFloor === f.key ? 'bg-brand-600 text-white shadow-md' : 'text-fg-3 hover:text-fg'
                            }`}
                        >
                            {f.label}
                        </button>
                    ))}
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                    {wings.length > 1 && (
                    <div className="relative">
                        <select
                            value={activeWing}
                            onChange={(e) => setSelectedWing(e.target.value)}
                            className="min-h-[44px] cursor-pointer appearance-none rounded-xl border border-fg/[0.08] bg-shell-900 py-2 pl-3.5 pr-8 text-sm font-semibold sm:min-h-0 sm:text-xs text-fg-2 outline-none transition hover:border-fg/20 focus:ring-2 focus:ring-brand-500/30"
                        >
                            <option value="ALL">{dict.hkAllWings}</option>
                            {wings.map((wing) => (
                                <option key={wing} value={wing}>{wing}</option>
                            ))}
                        </select>
                        <i className="fa-solid fa-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-fg-muted" aria-hidden="true"></i>
                    </div>
                    )}

                    <div className="relative">
                        <select
                            value={priorityFilter}
                            aria-label={dict.hkPriority}
                            onChange={(e) => setPriorityFilter(e.target.value)}
                            className="min-h-[44px] cursor-pointer appearance-none rounded-xl border border-fg/[0.08] bg-shell-900 py-2 pl-3.5 pr-8 text-sm font-semibold sm:min-h-0 sm:text-xs text-fg-2 outline-none transition hover:border-fg/20 focus:ring-2 focus:ring-brand-500/30"
                        >
                            <option value="priority">{dict.hkPriorityQueue}</option>
                            <option value="ALL">{dict.hkAllByNumber}</option>
                            <option value="dirty">{dict.hkDirtyOnly}</option>
                            <option value="cleaning">{dict.hkCleaningOnly}</option>
                            <option value="clean">{dict.hkReadyOnly}</option>
                        </select>
                        <i className="fa-solid fa-chevron-down pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-fg-muted" aria-hidden="true"></i>
                    </div>

                    <div className="flex items-center gap-1 rounded-xl border border-fg/[0.05] bg-shell-900 p-1">
                        <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            aria-label={dict.hkGridView}
                            className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg transition sm:h-8 sm:w-8 ${
                                viewMode === 'grid' ? 'bg-brand-600 text-white shadow-sm' : 'text-fg-muted hover:text-fg'
                            }`}
                        >
                            <i className="fa-solid fa-grip text-xs"></i>
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            aria-label={dict.hkListView}
                            className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg transition sm:h-8 sm:w-8 ${
                                viewMode === 'list' ? 'bg-brand-600 text-white shadow-sm' : 'text-fg-muted hover:text-fg'
                            }`}
                        >
                            <i className="fa-solid fa-list text-xs"></i>
                        </button>
                    </div>
                </div>
            </div>

            {/* MAIN CONTENT */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className="lg:col-span-8 xl:col-span-9">
                    {filteredRooms.length === 0 ? (
                        <div className="flex h-64 flex-col items-center justify-center rounded-xl border border-dashed border-fg/10 bg-shell-850 p-6 text-center">
                            <i className="fa-solid fa-broom text-3xl text-fg-subtle mb-3"></i>
                            <h3 className="font-display text-lg font-bold text-fg">{dict.hkNoMatch}</h3>
                            <p className="mt-1 text-xs text-fg-muted">{dict.hkNoMatchDesc}</p>
                        </div>
                    ) : (
                        <div className={viewMode === 'grid'
                            ? "grid grid-cols-1 gap-3.5 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4"
                            : "space-y-3"
                        }>
                            {filteredRooms.map((room) => {
                                const staff = staffFor(room.id);
                                const theme = STATUS_THEME[room.status] || STATUS_THEME.occupied;

                                return (
                                    <div
                                        key={room.id}
                                        className={`group relative overflow-hidden rounded-xl border-2 bg-shell-850 shadow-lg transition-all duration-200 ${theme.border} ${theme.ring}`}
                                    >
                                        <div
                                            className="pointer-events-none absolute inset-0 bg-cover bg-center opacity-10 transition-transform duration-500 group-hover:scale-105"
                                            style={{ backgroundImage: `url(${hotelSuite})` }}
                                        ></div>
                                        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-shell-850 via-shell-850/90 to-shell-850/70"></div>

                                        <div className="relative z-10 flex h-full flex-col justify-between p-4 space-y-3">
                                            <div className="flex items-start justify-between gap-2">
                                                <div className="font-display text-2xl font-bold leading-none text-fg tracking-tight">
                                                    {room.id}
                                                </div>
                                                <div className="flex-shrink-0">{renderStatusBadge(room)}</div>
                                            </div>

                                            <div className="space-y-0.5">
                                                <div className="text-sm font-semibold text-fg-2 truncate">{room.type}</div>
                                                <button
                                                    type="button"
                                                    onClick={(e) => handleCycleStaff(room.id, e)}
                                                    className="-ml-1 inline-flex min-h-[44px] cursor-pointer items-center gap-1.5 rounded-md px-1 text-xs font-medium text-fg-muted transition hover:text-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/50 sm:min-h-0 sm:py-1"
                                                    title={dict.hkClickReassign}
                                                >
                                                    <i className="fa-solid fa-user text-[10px] text-fg-subtle" aria-hidden="true"></i>
                                                    <span>{dict.hkStaffLabel}: {displayStaff(staff)}</span>
                                                </button>
                                            </div>

                                            <div className="pt-1">{renderActionButton(room)}</div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* RIGHT OPERATIONS SIDEBAR */}
                <div className="space-y-4 lg:col-span-4 xl:col-span-3">
                    <div className="rounded-xl border border-fg/[0.07] bg-shell-850 p-3.5 shadow-lg space-y-3">
                        <h3 className="font-display text-sm font-bold text-fg tracking-wide">{dict.hkQuickActions}</h3>
                        <div className="space-y-2">
                            <button
                                type="button"
                                onClick={handleAssignAllStaff}
                                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-brand-600 py-2.5 px-4 text-sm font-bold text-white shadow-md transition hover:bg-brand-500 active:scale-[0.98]"
                            >
                                <i className="fa-solid fa-user-plus text-xs"></i>
                                <span>{dict.hkAssignAllStaff}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    const firstCleaning = rooms.find(r => r.status === 'cleaning');
                                    if (firstCleaning) onOpenQc?.(firstCleaning.id);
                                    else triggerToast(dict.hkNoRoomsReady);
                                }}
                                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-fg/[0.08] bg-shell-900 py-2.5 px-4 text-sm font-semibold text-fg-2 transition hover:bg-fg/[0.06] hover:text-fg active:scale-[0.98]"
                            >
                                <i className="fa-solid fa-magnifying-glass text-xs text-fg-muted"></i>
                                <span>{dict.hkRequestInspector}</span>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    const mRoom = rooms.find(r => r.status === 'maintenance' || r.status === 'dnd');
                                    if (mRoom) onOpenEdit?.(mRoom.id);
                                    else triggerToast(dict.hkNoMaintenance);
                                }}
                                className="flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-fg/[0.08] bg-shell-900 py-2.5 px-4 text-sm font-semibold text-fg-2 transition hover:bg-fg/[0.06] hover:text-fg active:scale-[0.98]"
                            >
                                <i className="fa-solid fa-wrench text-xs text-fg-muted"></i>
                                <span>{dict.hkReportMaintenance}</span>
                            </button>
                        </div>
                    </div>

                    <div className="rounded-xl border border-fg/[0.07] bg-shell-850 p-3.5 shadow-lg space-y-3">
                        <div className="flex items-center gap-2">
                            <i className="fa-regular fa-calendar-check text-xs text-brand-400"></i>
                            <h3 className="font-display text-sm font-bold text-fg tracking-wide">{dict.hkTodaysTasks}</h3>
                        </div>

                        <div className="space-y-2 text-xs font-medium">
                            <div
                                onClick={() => setPriorityFilter('dirty')}
                                className="flex cursor-pointer items-center justify-between rounded-xl bg-shell-900 p-2.5 pl-3 border-l-4 border-rose-500 transition hover:bg-fg/[0.04] text-fg-3"
                            >
                                <span>{dirtyCount} {dict.hkCheckoutCleanings}</span>
                                <i className="fa-solid fa-chevron-right text-[10px] text-fg-subtle"></i>
                            </div>

                            <div
                                onClick={() => setPriorityFilter('cleaning')}
                                className="flex cursor-pointer items-center justify-between rounded-xl bg-shell-900 p-2.5 pl-3 border-l-4 border-amber-400 transition hover:bg-fg/[0.04] text-fg-3"
                            >
                                <span>{cleaningCount} {dict.hkInProgressTask}</span>
                                <i className="fa-solid fa-chevron-right text-[10px] text-fg-subtle"></i>
                            </div>

                            <div
                                onClick={() => setPriorityFilter('clean')}
                                className="flex cursor-pointer items-center justify-between rounded-xl bg-shell-900 p-2.5 pl-3 border-l-4 border-emerald-500 transition hover:bg-fg/[0.04] text-fg-3"
                            >
                                <span>{cleanCount} {dict.hkReadyForService}</span>
                                <i className="fa-solid fa-chevron-right text-[10px] text-fg-subtle"></i>
                            </div>

                            <div
                                onClick={() => {
                                    const m = rooms.find(r => r.status === 'maintenance' || r.status === 'dnd');
                                    if (m) onOpenEdit?.(m.id);
                                }}
                                className="flex cursor-pointer items-center justify-between rounded-xl bg-shell-900 p-2.5 pl-3 border-l-4 border-stone-500 transition hover:bg-fg/[0.04] text-fg-3"
                            >
                                <span>{maintenanceCount + dndCount} {dict.hkMaintenanceAlerts}</span>
                                <i className="fa-solid fa-chevron-right text-[10px] text-fg-subtle"></i>
                            </div>

                            <div className="flex items-center justify-between rounded-xl bg-shell-900 p-2.5 pl-3 border-l-4 border-blue-500 text-fg-3">
                                <span>{checkoutsToday} {dict.hkCheckoutsToday}</span>
                            </div>
                        </div>
                    </div>

                    <div className="rounded-xl border border-fg/[0.07] bg-shell-850 p-3.5 shadow-lg space-y-4">
                        <div className="flex items-center gap-2">
                            <i className="fa-solid fa-chart-pie text-xs text-brand-400"></i>
                            <h3 className="font-display text-sm font-bold text-fg tracking-wide">{dict.hkSummary}</h3>
                        </div>

                        <div className="flex items-center gap-3.5">
                            <div className="relative flex h-16 w-16 flex-shrink-0 items-center justify-center">
                                <svg className="h-16 w-16 -rotate-90 transform" viewBox="0 0 72 72">
                                    <circle cx="36" cy="36" r="30" stroke="rgba(255,255,255,0.08)" strokeWidth="6" fill="transparent" />
                                    <circle
                                        cx="36" cy="36" r="30" stroke="#10b981" strokeWidth="6"
                                        strokeDasharray={188.5}
                                        strokeDashoffset={188.5 - (188.5 * staffOccupancyPct) / 100}
                                        strokeLinecap="round" fill="transparent"
                                        className="transition-all duration-700 ease-out"
                                    />
                                </svg>
                                <span className="absolute font-display text-sm font-bold text-fg">{staffOccupancyPct}%</span>
                            </div>
                            <div>
                                <div className="text-xs font-bold text-fg">{dict.hkStaffOccupancy}</div>
                                <div className="text-[11px] text-fg-muted">{dict.hkTaskCompletion}</div>
                            </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-xs">
                            {[
                                { icon: 'fa-user', value: staffOnDuty, label: dict.hkStaffOnDuty },
                                { icon: 'fa-bed', value: cleanCount, label: dict.hkRoomsCompleted },
                                { icon: 'fa-broom', value: totalCount - cleanCount, label: dict.hkToGo },
                                { icon: 'fa-bell-slash', value: dndCount, label: dict.hkDndSkipped }
                            ].map((m) => (
                                <div key={m.label} className="flex items-center gap-2 rounded-xl bg-shell-900 p-2 text-fg-3">
                                    <i className={`fa-solid ${m.icon} text-fg-muted text-xs`}></i>
                                    <div>
                                        <span className="font-bold text-fg">{m.value}</span>
                                        <div className="text-[10px] text-fg-muted">{m.label}</div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
