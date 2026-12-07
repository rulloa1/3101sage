import React from 'react';
import BrandMark from './BrandMark';
import { PROPERTY, BRAND } from '../constants/brand';
import lobbyPhoto from '../assets/front-desk-interior.jpg';

// OPERATIONS NAV
// Order and wording follow the front-desk app the owner works every day:
// Front Desk, Housekeeping, Reservations, Messages, Cash & Folios,
// Property Audit, Maint / DND, Desk Copilot. Taxes & Deposits stays last — it
// is the bookkeeper's view and has no day-of-shift entry point.
const NAV = [
    { id: 'desk', icon: 'fa-solid fa-desktop', key: 'frontDeskTab' },
    { id: 'housekeeping', icon: 'fa-solid fa-broom', key: 'housekeepingTab' },
    { id: 'reservations', icon: 'fa-solid fa-calendar-check', key: 'reservationsTab' },
    { id: 'messages', icon: 'fa-brands fa-whatsapp', key: 'messagesTab', badge: 'messages' },
    { id: 'ledger', icon: 'fa-solid fa-cash-register', key: 'ledgerTab' },
    { id: 'audit', icon: 'fa-solid fa-file-shield', key: 'auditTab' },
    { id: 'maintenance', icon: 'fa-solid fa-screwdriver-wrench', key: 'maintenanceTab', badge: 'maintenance' },
    { id: 'copilot', icon: 'fa-solid fa-wand-magic-sparkles', key: 'copilotTab' },
    { id: 'reports', icon: 'fa-solid fa-file-invoice-dollar', key: 'reportsTab' }
];

const NAV_BUTTON =
    'flex w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2.5 py-2 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70';
const TOOL_BUTTON =
    'flex w-full items-center gap-2.5 rounded-lg px-3 py-1.5 text-left text-[11.5px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70';

export default function Sidebar({
    activeView,
    setActiveView,
    dict,
    maintenanceCount = 0,
    cloudStatus,
    forceCloudResync,
    onOpenEarlyCheckin,
    onOpenKeycardSleeve,
    onOpenShiftReport,
    onOpenRoomList,
    onOpenFlyers,
    onOpenPropertyMap,
    onOpenStaffKey,
    onOpenDeviceSetup,
    unreadMessages = 0
}) {
    const badgeFor = (item) => {
        if (item.badge === 'messages' && unreadMessages > 0) return { value: unreadMessages, tone: 'bg-brand-600 text-white' };
        if (item.badge === 'maintenance' && maintenanceCount > 0) return { value: maintenanceCount, tone: 'bg-violet-500/20 text-violet-700' };
        return null;
    };

    return (
        <aside className="hidden w-[248px] shrink-0 flex-col justify-between border-r border-fg/[0.07] bg-shell-900 lg:flex">
            <div className="flex flex-col gap-5 p-4">
                {/* Brand / property card */}
                <button
                    type="button"
                    onClick={() => setActiveView('desk')}
                    className="relative overflow-hidden rounded-lg border border-fg/[0.08] bg-[#121316] text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
                >
                    <img src={lobbyPhoto} alt="" aria-hidden="true" decoding="async" className="absolute inset-0 h-full w-full object-cover opacity-55" />
                    <span className="absolute inset-0 bg-[linear-gradient(0deg,rgba(18,19,22,0.92)_0%,rgba(18,19,22,0.62)_60%,rgba(18,19,22,0.45)_100%)]" aria-hidden="true"></span>
                    <span className="relative z-10 flex items-center gap-2.5 p-3">
                        <span className="flex h-8 w-9 shrink-0 items-center justify-center rounded bg-white p-1">
                            <BrandMark className="h-full w-full" />
                        </span>
                        <span className="min-w-0">
                            <span className="block truncate text-[13px] font-extrabold leading-tight text-white">OYO Galleria</span>
                            <span className="block truncate font-mono text-[10px] text-white/80">{BRAND.tag}</span>
                        </span>
                    </span>
                </button>

                {/* Operations */}
                <nav aria-label="Operations" className="flex flex-col gap-0.5">
                    {NAV.map((item) => {
                        const isActive = activeView === item.id;
                        const badge = badgeFor(item);
                        return (
                            <button
                                key={item.id}
                                type="button"
                                aria-current={isActive ? 'page' : undefined}
                                onClick={() => setActiveView(item.id)}
                                className={`${NAV_BUTTON} ${isActive
                                    ? 'border-fg/[0.12] bg-shell-850 text-fg shadow-sm'
                                    : 'border-transparent text-fg-muted hover:bg-fg/[0.05] hover:text-fg'}`}
                            >
                                <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-md ${isActive ? 'bg-fg/[0.08] text-brand-600' : 'text-fg-muted'}`}>
                                    <i className={`${item.icon} text-[12px]`} aria-hidden="true"></i>
                                </span>
                                <span className={`min-w-0 flex-1 truncate ${isActive ? 'text-[12.5px] font-bold' : 'text-[12.5px] font-semibold'}`}>{dict[item.key]}</span>
                                {badge && (
                                    <span className={`shrink-0 rounded-full px-1.5 py-0.5 font-mono text-[9.5px] font-bold tabular-nums ${badge.tone}`}>{badge.value}</span>
                                )}
                            </button>
                        );
                    })}
                </nav>

                {/* Property tools */}
                <nav aria-label="Property tools" className="flex flex-col gap-0.5 border-t border-fg/[0.07] pt-3">
                    <p className="px-3 font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-fg-subtle">Property tools</p>
                    <button type="button" onClick={onOpenPropertyMap} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-map w-4 text-center text-[11px] text-fg-muted" aria-hidden="true"></i>
                        Property Map
                    </button>
                    <button type="button" onClick={onOpenEarlyCheckin} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-hand-holding-dollar w-4 text-center text-[11px] text-emerald-600" aria-hidden="true"></i>
                        Early Check-In
                    </button>
                    <button type="button" onClick={onOpenKeycardSleeve} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-id-badge w-4 text-center text-[11px] text-sky-600" aria-hidden="true"></i>
                        Keycard Slip
                    </button>
                    <button type="button" onClick={onOpenShiftReport} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-clipboard-list w-4 text-center text-[11px] text-brand-600" aria-hidden="true"></i>
                        Shift Report
                    </button>
                    <a href="./owner/" className={TOOL_BUTTON}>
                        <i className="fa-solid fa-chart-line w-4 text-center text-[11px] text-brass-500" aria-hidden="true"></i>
                        Owner Showcase
                    </a>
                    <button type="button" onClick={onOpenFlyers} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-mobile-screen-button w-4 text-center text-[11px] text-amber-600" aria-hidden="true"></i>
                        Guest QR Mobile
                    </button>
                </nav>
            </div>

            {/* Property block */}
            <div className="flex flex-col gap-2.5 border-t border-fg/[0.07] p-4">
                <div className="flex items-start justify-between gap-2 px-1">
                    <div className="min-w-0">
                        <p className="text-[12px] font-bold leading-tight text-fg">{PROPERTY.address}</p>
                        <p className="text-[10.5px] font-medium text-fg-muted">Houston, TX 77056</p>
                    </div>
                    <button
                        type="button"
                        onClick={onOpenRoomList}
                        aria-label="Open room list"
                        title="Room list"
                        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-md border border-fg/10 text-fg-muted transition hover:text-fg"
                    >
                        <i className="fa-solid fa-layer-group text-[11px]" aria-hidden="true"></i>
                    </button>
                </div>

                <div className="rounded-lg border border-fg/[0.08] bg-fg/[0.02] px-2.5 py-2">
                    <div className="flex items-center gap-2.5">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-fg/[0.07] text-[9.5px] font-bold text-fg-2">PM</span>
                        <div className="min-w-0">
                            <p className="truncate text-[11.5px] font-bold text-fg">Property Manager</p>
                            <p className="truncate font-mono text-[9.5px] text-fg-muted">{cloudStatus?.connected ? 'Live Sync · Admin' : 'Local mode'}</p>
                        </div>
                    </div>

                    {/* QR-sync sign-in row: the same cloud channel the guest QR
                        pages sign in to. Clicking it re-syncs, or asks for the
                        staff key when this device has none. */}
                    <div className="mt-2 flex items-center gap-1.5 border-t border-fg/[0.07] pt-2">
                        <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${cloudStatus?.connected ? 'bg-emerald-500' : (cloudStatus?.needsKey ? 'bg-rose-500' : 'animate-pulse bg-amber-500')}`} aria-hidden="true"></span>
                        <span className="truncate font-mono text-[9.5px] font-semibold text-fg-muted">
                            QR sync · {cloudStatus?.connected ? 'live' : (cloudStatus?.label || 'offline')}
                        </span>
                        <button
                            type="button"
                            onClick={onOpenStaffKey}
                            className="ml-auto shrink-0 cursor-pointer rounded border border-fg/[0.12] px-1.5 py-0.5 text-[9.5px] font-bold text-fg-2 transition hover:bg-fg/[0.06]"
                            title="Enter the staff key on this device"
                        >
                            {cloudStatus?.connected ? 'Re-sync' : 'Sign in'}
                        </button>
                    </div>
                    <p className="mt-1.5 flex items-center justify-between gap-1">
                        <button type="button" onClick={forceCloudResync} className="cursor-pointer font-mono text-[9px] text-fg-subtle transition hover:text-fg">
                            Force sync
                        </button>
                        {onOpenDeviceSetup && (
                            <button type="button" onClick={onOpenDeviceSetup} className="cursor-pointer font-mono text-[9px] text-fg-subtle transition hover:text-fg">
                                Set up a device
                            </button>
                        )}
                    </p>
                </div>
            </div>
        </aside>
    );
}
