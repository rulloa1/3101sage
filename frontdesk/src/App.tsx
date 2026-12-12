import { useEffect, useState } from 'react';
import { CopilotDrawer } from './components/CopilotDrawer';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { StaffSignInGate } from './components/StaffSignInGate';
import { CopilotProvider } from './context/CopilotContext';
import { FirebaseQrProvider } from './context/FirebaseQrContext';
import { PropertyProvider, useProperty } from './context/PropertyContext';
import { PROPERTY_MEDIA } from './data/propertyMedia';
import { parseGuestRouteFromLocation } from './lib/qrLinks';
import { BillingView } from './views/BillingView';
import { CopilotView } from './views/CopilotView';
import { FrontDeskView } from './views/FrontDeskView';
import { GuestCheckInView } from './views/GuestCheckInView';
import { GuestPortalView } from './views/GuestPortalView';
import { HousekeepingView } from './views/HousekeepingView';
import { KeycardSlipView } from './views/KeycardSlipView';
import { MaintDndView } from './views/MaintDndView';
import { MessagesView } from './views/MessagesView';
import { PropertyAuditView } from './views/PropertyAuditView';
import { PropertyMapView } from './views/PropertyMapView';
import { ReservationsView } from './views/ReservationsView';
import { OwnerShowcaseView, ShiftReportView } from './views/ToolsViews';

function WorkspaceShell() {
  const { activeRoute } = useProperty();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [guestRoute, setGuestRoute] = useState(() => parseGuestRouteFromLocation());
  const [isDark, setIsDark] = useState(() => {
    try {
      return window.localStorage.getItem('oyo-theme') === 'dark';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      window.localStorage.setItem('oyo-theme', isDark ? 'dark' : 'light');
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }, [isDark]);

  useEffect(() => {
    const onPopState = () => setGuestRoute(parseGuestRouteFromLocation());
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Standalone public guest view when scanning a printed /suite/:id or /arrival QR flyer
  if (guestRoute.isStandaloneGuest) {
    return (
      <GuestPortalView
        standaloneMode
        lockedSuiteId={guestRoute.suiteId}
        lockedChannel={guestRoute.channel}
      />
    );
  }

  const openNav = () => setMobileNavOpen(true);

  return (
    <StaffSignInGate>
    <div className="min-h-screen flex bg-light-surface text-light-on-surface relative">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:px-4 focus:py-2.5 focus:rounded focus:bg-light-primary focus:text-light-on-primary focus:font-label focus:text-label-lg focus:shadow-lg"
      >
        Skip to main content
      </a>

      {/* Subtle Architectural Backdrop across Operations Workspace */}
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden print:hidden"
      >
        <img
          src={PROPERTY_MEDIA.galleriaSkyline}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center opacity-[0.09] scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-light-surface/80 via-light-surface/92 to-light-surface/96" />
      </div>

      <div className="relative z-10 flex flex-1 min-w-0">
        <Sidebar
          mobileOpen={mobileNavOpen}
          onCloseMobile={() => setMobileNavOpen(false)}
          isDark={isDark}
          onToggleTheme={() => setIsDark(prev => !prev)}
        />

        {activeRoute === 'front-desk' && <FrontDeskView onOpenMobileNav={openNav} />}
        {activeRoute === 'housekeeping' && <HousekeepingView onOpenMobileNav={openNav} />}
        {activeRoute === 'reservations' && <ReservationsView onOpenMobileNav={openNav} />}
        {activeRoute === 'messages' && <MessagesView onOpenMobileNav={openNav} />}
        {activeRoute === 'cash-folios' && <BillingView onOpenMobileNav={openNav} />}
        {activeRoute === 'property-audit' && <PropertyAuditView onOpenMobileNav={openNav} />}
        {activeRoute === 'property-map' && <PropertyMapView onOpenMobileNav={openNav} />}
        {activeRoute === 'maint-dnd' && <MaintDndView onOpenMobileNav={openNav} />}
        {activeRoute === 'guest-checkin' && <GuestCheckInView onOpenMobileNav={openNav} />}
        {activeRoute === 'keycard-slip' && <KeycardSlipView onOpenMobileNav={openNav} />}
        {activeRoute === 'guest-portal' && <GuestPortalView onOpenMobileNav={openNav} />}
        {activeRoute === 'shift-report' && <ShiftReportView onOpenMobileNav={openNav} />}
        {activeRoute === 'owner-showcase' && <OwnerShowcaseView onOpenMobileNav={openNav} />}
        {activeRoute === 'copilot' && <CopilotView onOpenMobileNav={openNav} />}

        <CopilotDrawer />
      </div>
    </div>
    </StaffSignInGate>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseQrProvider>
        <PropertyProvider>
          <CopilotProvider>
            <WorkspaceShell />
          </CopilotProvider>
        </PropertyProvider>
      </FirebaseQrProvider>
    </ErrorBoundary>
  );
}
