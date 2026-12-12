import React, { useEffect } from 'react';
import { useFirebaseQr } from '../context/FirebaseQrContext';
import { useProperty } from '../context/PropertyContext';
import { PROPERTY_MEDIA } from '../data/propertyMedia';
import type { NavRoute } from '../types';
import { AppIcon } from './AppIcon';
import { OyoBrandMark } from './OyoBrandMark';

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
  isDark?: boolean;
  onToggleTheme?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  mobileOpen,
  onCloseMobile,
  isDark = false,
  onToggleTheme,
}) => {
  const { activeRoute, navigate, tickets, threads } = useProperty();
  const { user, isAdmin, signInWithGoogle, signOutUser, liveSessions } = useFirebaseQr();

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen, onCloseMobile]);

  const activeMaintCount = tickets.filter(t => !t.resolved).length;
  const liveUnreadCount = liveSessions.filter(s => s.unreadByDesk).length;
  const unreadThreadsCount = threads.filter(t => t.unread).length + liveUnreadCount;

  const primaryItems: Array<{
    route: NavRoute;
    label: string;
    icon: string;
    badge?: number;
    badgeTone?: 'primary' | 'maint';
  }> = [
    { route: 'front-desk', label: 'Front Desk', icon: 'desk' },
    { route: 'housekeeping', label: 'Housekeeping', icon: 'cleaning_services' },
    { route: 'reservations', label: 'Reservations', icon: 'calendar_month' },
    {
      route: 'messages',
      label: 'Messages',
      icon: 'chat_bubble_outline',
      badge: unreadThreadsCount > 0 ? unreadThreadsCount : undefined,
      badgeTone: 'primary',
    },
    { route: 'cash-folios', label: 'Cash & Folios', icon: 'receipt_long' },
    { route: 'property-audit', label: 'Property Audit', icon: 'fact_check' },
    {
      route: 'maint-dnd',
      label: 'Maint / DND',
      icon: 'build',
      badge: activeMaintCount,
      badgeTone: 'maint',
    },
    { route: 'copilot', label: 'Desk Copilot', icon: 'voice_chat' },
  ];

  const toolItems: Array<{ route: NavRoute; label: string; icon: string }> = [
    { route: 'property-map', label: 'Property Map', icon: 'map' },
    { route: 'guest-checkin', label: 'Early Check-In', icon: 'schedule' },
    { route: 'keycard-slip', label: 'Keycard Slip', icon: 'badge' },
    { route: 'shift-report', label: 'Shift Report', icon: 'summarize' },
    { route: 'owner-showcase', label: 'Owner Showcase', icon: 'analytics' },
  ];

  const handleNav = (route: NavRoute) => {
    navigate(route);
    onCloseMobile();
  };

  const railContent = (
    <aside className="w-56 shrink-0 min-h-screen bg-light-surface-container-low border-r border-light-outline-variant flex flex-col justify-between">
      <div className="p-4 flex flex-col gap-6">
        {/* Property Brand Banner with Lobby Background Imagery */}
        <div className="relative rounded-md overflow-hidden border border-light-outline-variant bg-[#18181B]">
          <img
            src={PROPERTY_MEDIA.lobbyConcierge}
            alt="OYO Hotel & Apartments Houston Galleria lobby"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121316]/90 via-[#121316]/65 to-[#121316]/45" />
          <div className="relative z-10 flex items-center justify-between gap-2 p-3">
            <button
              type="button"
              onClick={() => handleNav('front-desk')}
              className="flex items-center gap-2.5 text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-white rounded min-w-0"
            >
              <OyoBrandMark size="md" />
              <div className="min-w-0">
                <p className="font-headline text-title-sm text-white truncate">OYO Galleria</p>
                <p className="font-mono text-[11px] text-white/80 tabular-nums">OYO #90631</p>
              </div>
            </button>

            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded text-white/85 hover:bg-white/15 cursor-pointer shrink-0"
            >
              <AppIcon name="close" size={18} />
            </button>
          </div>
        </div>

        {/* Primary Navigation */}
        <nav aria-label="Operations" className="flex flex-col gap-1">
          {primaryItems.map(item => {
            const isActive = activeRoute === item.route;
            return (
              <button
                key={item.route}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNav(item.route)}
                className={`w-full min-h-[44px] lg:min-h-0 flex items-center justify-between px-3 py-2 rounded transition-colors duration-state-change cursor-pointer text-left ${
                  isActive
                    ? 'bg-light-surface-container-lowest border border-light-outline-variant text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`inline-flex items-center justify-center w-7 h-7 rounded-md shrink-0 transition-colors ${
                      isActive
                        ? 'bg-light-surface-variant text-light-primary'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    <AppIcon name={item.icon} size={16} strokeWidth={isActive ? 2.15 : 1.85} duotone={isActive} />
                  </span>
                  <span
                    className={`truncate whitespace-nowrap ${
                      isActive ? 'font-label text-label-lg' : 'font-body text-body-md'
                    }`}
                  >
                    {item.label}
                  </span>
                </span>
                {item.badge !== undefined && (
                  <span
                    className={`inline-flex items-center justify-center min-w-6 h-6 px-1.5 rounded-full font-mono text-label-sm tabular-nums shrink-0 ${
                      item.badgeTone === 'primary'
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-status-maint-bg text-status-maint'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Property Tools */}
        <nav aria-label="Property tools" className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant">
          <p className="px-3 font-label text-label-sm uppercase text-light-outline">Property tools</p>
          {toolItems.map(tool => {
            const isActive = activeRoute === tool.route;
            return (
              <button
                key={tool.route}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => handleNav(tool.route)}
                className={`w-full min-h-[44px] lg:min-h-0 flex items-center gap-2.5 px-3 py-1.5 rounded transition-colors duration-state-change cursor-pointer text-left ${
                  isActive
                    ? 'bg-light-surface-container-lowest border border-light-outline-variant text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:bg-light-surface-container border border-transparent'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center w-6 h-6 rounded shrink-0 ${
                    isActive ? 'bg-light-surface-variant text-light-primary' : 'text-light-on-surface-variant'
                  }`}
                >
                  <AppIcon name={tool.icon} size={15} strokeWidth={isActive ? 2.15 : 1.85} duotone={isActive} />
                </span>
                <span
                  className={`truncate whitespace-nowrap ${
                    isActive ? 'font-label text-label-lg' : 'font-body text-body-sm'
                  }`}
                >
                  {tool.label}
                </span>
              </button>
            );
          })}

          <button
            type="button"
            aria-current={activeRoute === 'guest-portal' ? 'page' : undefined}
            onClick={() => handleNav('guest-portal')}
            className={`w-full min-h-[44px] lg:min-h-0 flex items-center gap-2.5 px-3 py-1.5 rounded transition-colors duration-state-change cursor-pointer text-left ${
              activeRoute === 'guest-portal'
                ? 'bg-light-surface-container-lowest border border-light-outline-variant text-light-primary shadow-sm'
                : 'text-light-on-surface-variant hover:bg-light-surface-container border border-transparent'
            }`}
          >
            <span
              className={`inline-flex items-center justify-center w-6 h-6 rounded shrink-0 ${
                activeRoute === 'guest-portal'
                  ? 'bg-light-surface-variant text-light-primary'
                  : 'text-light-on-surface-variant'
              }`}
            >
              <AppIcon
                name="smartphone"
                size={15}
                strokeWidth={activeRoute === 'guest-portal' ? 2.15 : 1.85}
                duotone={activeRoute === 'guest-portal'}
              />
            </span>
            <span
              className={`truncate whitespace-nowrap ${
                activeRoute === 'guest-portal' ? 'font-label text-label-lg' : 'font-body text-body-sm'
              }`}
            >
              Guest QR Mobile
            </span>
          </button>
        </nav>
      </div>

      {/* Shift & Property Manager Footer */}
      <div className="p-4 border-t border-light-outline-variant flex flex-col gap-3">
        <div className="px-2 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="font-label text-label-lg text-light-on-surface">3101 Sage Rd</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">Houston, TX 77056</p>
          </div>
          {onToggleTheme && (
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to Daylight mode' : 'Switch to Night Shift dark mode'}
              title={isDark ? 'Daylight mode' : 'Night Shift mode'}
              className="inline-flex items-center justify-center w-9 h-9 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-primary hover:bg-light-surface-container transition-colors cursor-pointer shrink-0"
            >
              <AppIcon name={isDark ? 'wb_sunny' : 'nights_stay'} size={16} duotone />
            </button>
          )}
        </div>
        <div className="flex flex-col gap-2 px-2.5 py-2.5 rounded bg-light-surface-container-lowest border border-light-outline-variant">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-light-surface-variant text-light-primary flex items-center justify-center shrink-0">
              <span className="font-label text-label-sm">
                {user?.displayName ? user.displayName.slice(0, 2).toUpperCase() : 'PM'}
              </span>
            </div>
            <div className="min-w-0">
              <p className="font-label text-label-lg text-light-on-surface truncate">
                {user ? user.displayName || 'Staff User' : 'Property Manager'}
              </p>
              <p className="font-mono text-[11px] text-light-on-surface-variant truncate">
                {user ? (isAdmin ? 'Live Sync · Admin' : 'Signed In') : '11:54 PM · Dec 5'}
              </p>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="w-full py-1.5 px-2 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-on-surface hover:bg-light-surface-container-low font-label text-[12px] cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="w-full py-1.5 px-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-[12px] cursor-pointer"
            >
              Sign In for Live QR Sync
            </button>
          )}
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Persistent Rail */}
      <div className="hidden lg:block shrink-0 print:hidden">{railContent}</div>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Operations navigation"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div
            className="fixed inset-0 bg-black/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full overflow-y-auto">{railContent}</div>
        </div>
      )}
    </>
  );
};
