import React, { useState } from 'react';
import { getTheme, applyTheme } from '../services/themeService';
import { OYO_LOGO, PROPERTY } from '../constants/brand';

const NAV = [
    { id: 'desk', icon: 'fa-solid fa-desktop', key: 'frontDeskTab' },
    { id: 'housekeeping', icon: 'fa-solid fa-broom', key: 'housekeepingTab' },
    { id: 'reservations', icon: 'fa-solid fa-calendar-check', key: 'reservationsTab' },
    { id: 'messages', icon: 'fa-brands fa-whatsapp', key: 'messagesTab' },
    { id: 'ledger', icon: 'fa-solid fa-cash-register', key: 'ledgerTab' },
    { id: 'audit', icon: 'fa-solid fa-file-shield', key: 'auditTab' }
];

const ICON_BUTTON =
    'inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-fg/[0.08] bg-fg/[0.03] px-2.5 py-2 text-[11px] font-semibold text-fg-3 transition hover:border-fg/20 hover:text-fg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70';

export default function TopBar({
    activeView,
    setActiveView,
    dict,
    currentLang,
    toggleLanguage,
    searchQuery,
    setSearchQuery,
    cloudStatus,
    forceCloudResync,
    onOpenRoomList,
    maintenanceCount,
    unreadMessages = 0
}) {
    const [theme, setTheme] = useState(getTheme);
    return (
        <header className="sticky top-0 z-30 border-b border-fg/[0.06] bg-shell-900/95 backdrop-blur-md">
            <div className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white p-1.5 lg:hidden">
                    <img src={OYO_LOGO} alt="OYO" className="h-full w-full object-contain" />
                </span>

                <button
                    type="button"
                    onClick={onOpenRoomList}
                    className="flex min-w-0 cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-left transition hover:bg-fg/[0.05] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70"
                    title="Open suite inventory"
                >
                    <i className="fa-solid fa-location-dot text-[12px] text-brand-400" aria-hidden="true"></i>
                    <span className="min-w-0">
                        <span className="block truncate text-[12.5px] font-bold text-fg">{PROPERTY.shortName} · {PROPERTY.crossStreets}</span>
                        <span className="hidden text-[10px] font-medium uppercase tracking-[0.14em] text-fg-subtle sm:block">OYO #{PROPERTY.oyoId}</span>
                    </span>
                    <i className="fa-solid fa-chevron-down text-[9px] text-fg-subtle" aria-hidden="true"></i>
                </button>

                {activeView === 'desk' && (
                    <div className="relative ml-auto hidden max-w-md flex-1 md:block">
                        <i className="fa-solid fa-magnifying-glass pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-fg-subtle" aria-hidden="true"></i>
                        <input
                            type="search"
                            value={searchQuery}
                            onChange={(event) => setSearchQuery(event.target.value)}
                            placeholder={dict.searchPlaceholder}
                            aria-label={dict.searchPlaceholder}
                            className="w-full rounded-lg border border-fg/[0.08] bg-shell-850 py-2 pl-8 pr-3 text-[12px] font-medium text-fg-2 placeholder:text-fg-subtle focus:border-brand-500/60 focus:outline-none focus:ring-2 focus:ring-brand-500/20"
                        />
                        {searchQuery && (
                            <button
                                type="button"
                                onClick={() => setSearchQuery('')}
                                aria-label={dict.clearFilters}
                                className="absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded p-1 text-fg-subtle transition hover:text-fg"
                            >
                                <i className="fa-solid fa-xmark text-[10px]" aria-hidden="true"></i>
                            </button>
                        )}
                    </div>
                )}

                <div className="ml-auto flex items-center gap-2 md:ml-0">
                    <button
                        type="button"
                        onClick={forceCloudResync}
                        className={`${ICON_BUTTON} relative`}
                        title={cloudStatus.connected ? 'Cloud sync live — click to force a re-sync' : (cloudStatus.needsKey ? 'Sync is off on this device — click to enter the staff key' : 'Reconnecting — click to retry now')}
                        aria-label={cloudStatus.connected ? 'Cloud sync live' : cloudStatus.label}
                    >
                        <i className="fa-solid fa-tower-broadcast text-[12px]" aria-hidden="true"></i>
                        <span className={`h-1.5 w-1.5 rounded-full ${cloudStatus.connected ? 'bg-emerald-400' : (cloudStatus.needsKey ? 'bg-rose-400' : 'animate-pulse bg-amber-400')}`} aria-hidden="true"></span>
                        {maintenanceCount > 0 && (
                            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-brand-600 px-1 text-[9px] font-bold text-white">{maintenanceCount}</span>
                        )}
                    </button>

                    <button
                        type="button"
                        onClick={() => {
                            const next = theme === 'dark' ? 'light' : 'dark';
                            applyTheme(next);
                            setTheme(next);
                        }}
                        aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
                        title={theme === 'dark' ? 'Light theme' : 'Dark theme'}
                        className={ICON_BUTTON}
                    >
                        <i className={`fa-solid ${theme === 'dark' ? 'fa-sun' : 'fa-moon'} text-[13px]`} aria-hidden="true"></i>
                    </button>

                    <button
                        type="button"
                        onClick={toggleLanguage}
                        aria-label={currentLang === 'en' ? 'Switch to Spanish' : 'Switch to English'}
                        title={currentLang === 'en' ? 'Cambiar a Español' : 'Switch to English'}
                        className={ICON_BUTTON}
                    >
                        <i className="fa-solid fa-language text-[13px]" aria-hidden="true"></i>
                        <span>{currentLang === 'en' ? 'ES' : 'EN'}</span>
                    </button>

                    <div className="hidden items-center gap-2 rounded-lg border border-fg/[0.08] bg-fg/[0.03] py-1 pl-1 pr-3 sm:flex">
                        <span className="flex h-7 w-7 items-center justify-center rounded-md bg-brand-600 text-[10px] font-bold text-white">PM</span>
                        <span className="text-[11.5px] font-semibold text-fg-2">Property Manager</span>
                    </div>
                </div>
            </div>

            <div className="flex gap-1 overflow-x-auto border-t border-fg/[0.06] px-3 py-2 lg:hidden" role="tablist" aria-label="Switch operations view">
                {NAV.map((item) => {
                    const isActive = activeView === item.id;
                    return (
                        <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={isActive}
                            onClick={() => setActiveView(item.id)}
                            className={`flex shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-[11.5px] font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500/70 ${
                                isActive ? 'bg-fg/[0.09] text-fg ring-1 ring-inset ring-fg/10' : 'text-fg-muted hover:bg-fg/[0.06] hover:text-fg'
                            }`}
                        >
                            <i className={`${item.icon} text-[11px]`} aria-hidden="true"></i>
                            {dict[item.key]}
                            {item.id === 'messages' && unreadMessages > 0 && (
                                <span className="rounded-full bg-emerald-500 px-1.5 py-0.5 text-[9px] font-bold text-white">{unreadMessages}</span>
                            )}
                        </button>
                    );
                })}
            </div>
        </header>
    );
}
