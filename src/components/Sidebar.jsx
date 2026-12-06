import React from 'react';
import { OYO_LOGO, OYO_LISTING_URL, PROPERTY } from '../constants/brand';
import propertyPhoto from '../assets/hotel-front-desk-parc.jpg';

const NAV = [
    { id: 'desk', icon: 'fa-solid fa-desktop', key: 'frontDeskTab' },
    { id: 'housekeeping', icon: 'fa-solid fa-broom', key: 'housekeepingTab' },
    { id: 'reservations', icon: 'fa-solid fa-calendar-check', key: 'reservationsTab' },
    { id: 'messages', icon: 'fa-brands fa-whatsapp', key: 'messagesTab' },
    { id: 'ledger', icon: 'fa-solid fa-cash-register', key: 'ledgerTab' },
    { id: 'audit', icon: 'fa-solid fa-file-shield', key: 'auditTab' }
];

const TOOL_BUTTON =
    'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[12px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70';

export default function Sidebar({
    activeView,
    setActiveView,
    dict,
    inventorySource,
    maintenanceCount,
    cloudStatus,
    forceCloudResync,
    onOpenEarlyCheckin,
    onOpenKeycardSleeve,
    onOpenShiftReport,
    onOpenRoomList,
    onOpenFlyers,
    unreadMessages = 0
}) {
    return (
        <aside className="hidden w-[236px] shrink-0 flex-col border-r border-fg/[0.06] bg-shell-900 px-4 py-5 lg:flex">
            <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white p-1.5">
                    <img src={OYO_LOGO} alt="OYO" className="h-full w-full object-contain" />
                </span>
                <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold tracking-tight text-fg">RoomSync Pro</p>
                    <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">OYO #{PROPERTY.oyoId}</p>
                </div>
            </div>

            <nav className="mt-7 space-y-1" aria-label="Operations views">
                {NAV.map((item) => {
                    const isActive = activeView === item.id;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            aria-current={isActive ? 'page' : undefined}
                            onClick={() => setActiveView(item.id)}
                            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70 ${
                                isActive
                                    ? 'bg-fg/[0.08] text-fg ring-1 ring-inset ring-fg/10'
                                    : 'text-fg-muted hover:bg-fg/[0.06] hover:text-fg'
                            }`}
                        >
                            <i className={`${item.icon} w-4 text-center text-[13px]`} aria-hidden="true"></i>
                            <span className="truncate">{dict[item.key]}</span>
                            {item.id === 'messages' && unreadMessages > 0 && (
                                <span className="ml-auto rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{unreadMessages}</span>
                            )}
                        </button>
                    );
                })}

                <button
                    type="button"
                    onClick={onOpenRoomList}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                >
                    <i className="fa-solid fa-layer-group w-4 text-center text-[13px]" aria-hidden="true"></i>
                    <span className="truncate">Inventory</span>
                    {inventorySource === 'model' && (
                        <span className="ml-auto rounded bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-300">Model</span>
                    )}
                </button>

                {maintenanceCount > 0 && (
                    <button
                        type="button"
                        onClick={() => setActiveView('desk')}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                    >
                        <i className="fa-solid fa-screwdriver-wrench w-4 text-center text-[13px]" aria-hidden="true"></i>
                        <span className="truncate">{dict.maintenance}</span>
                        <span className="ml-auto rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{maintenanceCount}</span>
                    </button>
                )}
            </nav>

            <div className="mt-7">
                <p className="px-3 text-[9.5px] font-bold uppercase tracking-[0.18em] text-fg-subtle">Property tools</p>
                <div className="mt-2 space-y-0.5">
                    <button type="button" onClick={onOpenEarlyCheckin} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-hand-holding-dollar w-4 text-center text-[12px] text-emerald-400" aria-hidden="true"></i>
                        {dict.earlyCheckin}
                    </button>
                    <button type="button" onClick={onOpenKeycardSleeve} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-qrcode w-4 text-center text-[12px] text-sky-400" aria-hidden="true"></i>
                        {dict.keycardBtn}
                    </button>
                    <button type="button" onClick={onOpenShiftReport} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-clipboard-list w-4 text-center text-[12px] text-brand-400" aria-hidden="true"></i>
                        {dict.shiftReportBtn}
                    </button>
                    <button type="button" onClick={onOpenFlyers} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-qrcode w-4 text-center text-[12px] text-amber-400" aria-hidden="true"></i>
                        {dict.flyersTitle}
                    </button>
                    <a href={OYO_LISTING_URL} target="_blank" rel="noopener noreferrer" className={TOOL_BUTTON}>
                        <i className="fa-solid fa-arrow-up-right-from-square w-4 text-center text-[12px] text-fg-subtle" aria-hidden="true"></i>
                        OYO listing
                    </a>
                </div>
            </div>

            <div className="mt-auto pt-6">
                <div className="rounded-xl border border-fg/[0.07] bg-shell-850 p-3">
                    <img src={propertyPhoto} alt="" className="h-16 w-full rounded-lg object-cover" />
                    <p className="mt-2.5 text-[11.5px] font-bold text-fg">{PROPERTY.address}</p>
                    <p className="text-[10.5px] font-medium text-fg-subtle">{PROPERTY.city}</p>
                    <button
                        type="button"
                        onClick={forceCloudResync}
                        className="mt-2 flex w-full cursor-pointer items-center gap-1.5 rounded-md bg-fg/[0.04] px-2 py-1.5 text-[10px] font-semibold text-fg-3 transition hover:bg-fg/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                        title={cloudStatus.connected ? 'Cloud sync live — click to force a re-sync' : (cloudStatus.needsKey ? 'Sync is off on this device — click to enter the staff key' : 'Reconnecting — click to retry now')}
                    >
                        <span className={`h-1.5 w-1.5 rounded-full ${cloudStatus.connected ? 'bg-emerald-400' : (cloudStatus.needsKey ? 'bg-rose-400' : 'animate-pulse bg-amber-400')}`} aria-hidden="true"></span>
                        <span className="truncate">{cloudStatus.connected ? 'Property online' : cloudStatus.label}</span>
                    </button>
                </div>
            </div>
        </aside>
    );
}
import React from 'react';
import { OYO_LOGO, OYO_LISTING_URL, PROPERTY } from '../constants/brand';
import propertyPhoto from '../assets/hotel-front-desk-parc.jpg';

const NAV = [
    { id: 'desk', icon: 'fa-solid fa-desktop', key: 'frontDeskTab' },
    { id: 'housekeeping', icon: 'fa-solid fa-broom', key: 'housekeepingTab' },
    { id: 'reservations', icon: 'fa-solid fa-calendar-check', key: 'reservationsTab' },
    { id: 'messages', icon: 'fa-brands fa-whatsapp', key: 'messagesTab' },
    { id: 'ledger', icon: 'fa-solid fa-cash-register', key: 'ledgerTab' },
    { id: 'audit', icon: 'fa-solid fa-file-shield', key: 'auditTab' }
];

const TOOL_BUTTON =
    'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[12px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70';

export default function Sidebar({
    activeView,
    setActiveView,
    dict,
    inventorySource,
    maintenanceCount,
    cloudStatus,
    forceCloudResync,
    onOpenEarlyCheckin,
    onOpenKeycardSleeve,
    onOpenShiftReport,
    onOpenRoomList,
    onOpenFlyers,
    unreadMessages = 0
}) {
    return (
        <aside className="hidden w-[236px] shrink-0 flex-col border-r border-fg/[0.06] bg-shell-900 px-4 py-5 lg:flex">
            <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-white p-1.5">
                    <img src={OYO_LOGO} alt="OYO" className="h-full w-full object-contain" />
                </span>
                <div className="min-w-0">
                    <p className="truncate text-[13px] font-extrabold tracking-tight text-fg">RoomSync Pro</p>
                    <p className="truncate text-[10px] font-semibold uppercase tracking-[0.16em] text-fg-subtle">OYO #{PROPERTY.oyoId}</p>
                </div>
            </div>

            <nav className="mt-7 space-y-1" aria-label="Operations views">
                {NAV.map((item) => {
                    const isActive = activeView === item.id;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            aria-current={isActive ? 'page' : undefined}
                            onClick={() => setActiveView(item.id)}
                            className={`flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70 ${
                                isActive
                                    ? 'bg-fg/[0.08] text-fg ring-1 ring-inset ring-fg/10'
                                    : 'text-fg-muted hover:bg-fg/[0.06] hover:text-fg'
                            }`}
                        >
                            <i className={`${item.icon} w-4 text-center text-[13px]`} aria-hidden="true"></i>
                            <span className="truncate">{dict[item.key]}</span>
                            {item.id === 'messages' && unreadMessages > 0 && (
                                <span className="ml-auto rounded-full bg-emerald-500 px-1.5 py-0.5 text-[10px] font-bold text-white">{unreadMessages}</span>
                            )}
                        </button>
                    );
                })}

                <button
                    type="button"
                    onClick={onOpenRoomList}
                    className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                >
                    <i className="fa-solid fa-layer-group w-4 text-center text-[13px]" aria-hidden="true"></i>
                    <span className="truncate">Inventory</span>
                    {inventorySource === 'model' && (
                        <span className="ml-auto rounded bg-amber-400/15 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-amber-300">Model</span>
                    )}
                </button>

                {maintenanceCount > 0 && (
                    <button
                        type="button"
                        onClick={() => setActiveView('desk')}
                        className="flex w-full cursor-pointer items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-semibold text-fg-muted transition hover:bg-fg/[0.06] hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                    >
                        <i className="fa-solid fa-screwdriver-wrench w-4 text-center text-[13px]" aria-hidden="true"></i>
                        <span className="truncate">{dict.maintenance}</span>
                        <span className="ml-auto rounded-full bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold text-white">{maintenanceCount}</span>
                    </button>
                )}
            </nav>

            <div className="mt-7">
                <p className="px-3 text-[9.5px] font-bold uppercase tracking-[0.18em] text-fg-subtle">Property tools</p>
                <div className="mt-2 space-y-0.5">
                    <button type="button" onClick={onOpenEarlyCheckin} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-hand-holding-dollar w-4 text-center text-[12px] text-emerald-400" aria-hidden="true"></i>
                        {dict.earlyCheckin}
                    </button>
                    <button type="button" onClick={onOpenKeycardSleeve} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-qrcode w-4 text-center text-[12px] text-sky-400" aria-hidden="true"></i>
                        {dict.keycardBtn}
                    </button>
                    <button type="button" onClick={onOpenShiftReport} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-clipboard-list w-4 text-center text-[12px] text-brand-400" aria-hidden="true"></i>
                        {dict.shiftReportBtn}
                    </button>
                    <button type="button" onClick={onOpenFlyers} className={TOOL_BUTTON}>
                        <i className="fa-solid fa-qrcode w-4 text-center text-[12px] text-amber-400" aria-hidden="true"></i>
                        {dict.flyersTitle}
                    </button>
                    <a href="./owner/" className={TOOL_BUTTON}>
                        <i className="fa-solid fa-chart-line w-4 text-center text-[12px] text-brass-400" aria-hidden="true"></i>
                        Owner showcase
                    </a>
                    <a href={OYO_LISTING_URL} target="_blank" rel="noopener noreferrer" className={TOOL_BUTTON}>
                        <i className="fa-solid fa-arrow-up-right-from-square w-4 text-center text-[12px] text-fg-subtle" aria-hidden="true"></i>
                        OYO listing
                    </a>
                </div>
            </div>

            <div className="mt-auto pt-6">
                <div className="rounded-xl border border-fg/[0.07] bg-shell-850 p-3">
                    <img src={propertyPhoto} alt="" className="h-16 w-full rounded-lg object-cover" />
                    <p className="mt-2.5 text-[11.5px] font-bold text-fg">{PROPERTY.address}</p>
                    <p className="text-[10.5px] font-medium text-fg-subtle">{PROPERTY.city}</p>
                    <button
                        type="button"
                        onClick={forceCloudResync}
                        className="mt-2 flex w-full cursor-pointer items-center gap-1.5 rounded-md bg-fg/[0.04] px-2 py-1.5 text-[10px] font-semibold text-fg-3 transition hover:bg-fg/[0.08] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                        title={cloudStatus.connected ? 'Cloud sync live — click to force a re-sync' : 'Reconnecting — click to retry now'}
                    >
                        <span className={`h-1.5 w-1.5 rounded-full ${cloudStatus.connected ? 'bg-emerald-400' : 'animate-pulse bg-amber-400'}`} aria-hidden="true"></span>
                        <span className="truncate">{cloudStatus.connected ? 'Property online' : cloudStatus.label}</span>
                    </button>
                </div>
            </div>
        </aside>
    );
}
