import React, { useEffect, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { Modal } from '../components/Modal';
import { MoveGuestModal } from '../components/MoveGuestModal';
import { useFirebaseQr } from '../context/FirebaseQrContext';
import { type RoomImportEntry, useProperty } from '../context/PropertyContext';
import { PROPERTY_MEDIA } from '../data/propertyMedia';
import { getSuiteSide } from '../lib/folioMath';
import type { PropertySide, SuiteStatus, WingId } from '../types';

const ACTION_CONFIG: Record<SuiteStatus, { label: string; next: SuiteStatus; btnClass: string }> = {
  clean: {
    label: 'Check In',
    next: 'occupied',
    btnClass: 'bg-light-secondary-container text-light-on-secondary-container',
  },
  cleaning: {
    label: 'QC & Clean',
    next: 'clean',
    btnClass: 'bg-status-cleaning-bg text-status-cleaning',
  },
  dirty: {
    label: 'Start Clean',
    next: 'cleaning',
    btnClass: 'bg-light-error-container text-light-on-error-container',
  },
  occupied: {
    label: 'Check Out',
    next: 'dirty',
    btnClass: 'bg-light-tertiary-container text-light-on-tertiary-container',
  },
  maint: {
    label: 'Mark Dirty',
    next: 'dirty',
    btnClass: 'bg-status-maint-bg text-status-maint',
  },
};

const COLUMNS: Array<{
  key: SuiteStatus;
  title: string;
  dotClass: string;
  badgeClass: string;
}> = [
  {
    key: 'clean',
    title: 'Clean / Ready',
    dotClass: 'bg-light-secondary',
    badgeClass: 'bg-light-secondary-container text-light-on-secondary-container',
  },
  {
    key: 'cleaning',
    title: 'In Progress',
    dotClass: 'bg-status-cleaning',
    badgeClass: 'bg-status-cleaning-bg text-status-cleaning',
  },
  {
    key: 'dirty',
    title: 'Dirty / Vacant',
    dotClass: 'bg-light-error',
    badgeClass: 'bg-light-error-container text-light-on-error-container',
  },
  {
    key: 'occupied',
    title: 'Occupied',
    dotClass: 'bg-light-tertiary',
    badgeClass: 'bg-light-tertiary-container text-light-on-tertiary-container',
  },
  {
    key: 'maint',
    title: 'Maint / DND',
    dotClass: 'bg-status-maint',
    badgeClass: 'bg-status-maint-bg text-status-maint',
  },
];

function parseRoomListText(raw: string): RoomImportEntry[] {
  const entries: RoomImportEntry[] = [];
  const lines = raw.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || /^#/.test(line) || /^(room|suite|id)\b/i.test(line)) continue;
    const parts = line.split(/[,\t|]/).map(p => p.trim());
    const idMatch = parts[0]?.match(/\d+/);
    if (!idMatch) continue;
    const id = Number(idMatch[0]);
    if (!Number.isInteger(id) || id < 1 || id > 999) continue;

    const type = parts[1] && parts[1].length > 0 ? parts[1] : 'Standard Room';
    const maybeRate = parts[2] ? Number(parts[2].replace(/[^0-9.]/g, '')) : undefined;
    const rate = maybeRate && Number.isFinite(maybeRate) && maybeRate > 0 ? maybeRate : undefined;
    const rawSide = (parts[3] || '').toLowerCase();
    const side: PropertySide | undefined =
      rawSide === 'garage'
        ? 'garage'
        : rawSide === 'oyo'
        ? 'oyo'
        : id >= 100
        ? 'garage'
        : 'oyo';

    entries.push({ id, type, rate, side });
  }
  return entries;
}

export const FrontDeskView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const {
    oyoViewOnly,
    setOyoViewOnly,
    suites,
    folios,
    hasCustomRoomList,
    updateSuiteStatus,
    addSuite,
    addGarageRooms50,
    importRoomList,
    shiftCheckins,
    shiftCheckouts,
    shiftTurned,
    completeGuestCheckIn,
    openCheckInWithPrefill,
  } = useProperty();
  const { isAdmin } = useFirebaseQr();

  const [activeWing, setActiveWing] = useState<'all' | WingId>('all');
  const [walkInOnly, setWalkInOnly] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [openMenuSuiteId, setOpenMenuSuiteId] = useState<number | null>(null);
  const [statusBanner, setStatusBanner] = useState('');

  // Quick Check-In Modal
  const [checkinModalOpen, setCheckinModalOpen] = useState(false);
  const [selectedCheckinSuiteId, setSelectedCheckinSuiteId] = useState<number | ''>('');
  const [checkinGuestName, setCheckinGuestName] = useState('');
  const [checkinNights, setCheckinNights] = useState(2);
  const [checkinPayment, setCheckinPayment] = useState('Card on file');

  // Add Suite Modal
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newSuiteNumber, setNewSuiteNumber] = useState('');
  const [newSuiteWing, setNewSuiteWing] = useState<WingId>('17-32');
  const [newSuiteType, setNewSuiteType] = useState('1BR Queen Suite');
  const [newSuiteNote, setNewSuiteNote] = useState('');
  const [addSuiteError, setAddSuiteError] = useState('');

  // Room List Modal
  const [roomListModalOpen, setRoomListModalOpen] = useState(false);
  const [roomListText, setRoomListText] = useState('');
  const [roomListFeedback, setRoomListFeedback] = useState('');
  const [roomListError, setRoomListError] = useState('');

  // Move / Transfer Guest Modal
  const [moveModalOpen, setMoveModalOpen] = useState(false);
  const [moveInitialFromId, setMoveInitialFromId] = useState<number | undefined>(undefined);

  useEffect(() => {
    if (oyoViewOnly && activeWing === 'garage') {
      setActiveWing('all');
    }
  }, [oyoViewOnly, activeWing]);

  useEffect(() => {
    const closeMenu = () => setOpenMenuSuiteId(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenMenuSuiteId(null);
    };
    if (openMenuSuiteId !== null) {
      window.addEventListener('click', closeMenu);
      window.addEventListener('keydown', onKeyDown);
      return () => {
        window.removeEventListener('click', closeMenu);
        window.removeEventListener('keydown', onKeyDown);
      };
    }
  }, [openMenuSuiteId]);

  const visibleSuites = oyoViewOnly
    ? suites.filter(s => getSuiteSide(s) === 'oyo')
    : suites;
  const garageCount = suites.filter(s => getSuiteSide(s) === 'garage').length;
  const cleanSuites = visibleSuites.filter(s => s.status === 'clean');

  const filtered = visibleSuites.filter(s => {
    if (activeWing !== 'all' && s.wing !== activeWing) return false;
    if (walkInOnly && s.status !== 'clean') return false;
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      const folioGuest = folios.find(f => f.id === s.id)?.guest ?? '';
      const text = `suite ${s.id} ${s.type} ${s.note} ${s.wing} ${s.guestName ?? ''} ${folioGuest} ${getSuiteSide(s)}`.toLowerCase();
      if (!text.includes(q)) return false;
    }
    return true;
  });

  const total = visibleSuites.length || 1;
  const allCounts: Record<SuiteStatus, number> = {
    clean: visibleSuites.filter(s => s.status === 'clean').length,
    cleaning: visibleSuites.filter(s => s.status === 'cleaning').length,
    dirty: visibleSuites.filter(s => s.status === 'dirty').length,
    occupied: visibleSuites.filter(s => s.status === 'occupied').length,
    maint: visibleSuites.filter(s => s.status === 'maint').length,
  };

  const readinessPct = Math.round((allCounts.clean / total) * 100);
  const occPct = Math.round((allCounts.occupied / total) * 100);
  const circumference = 163.36;
  const strokeDashoffset = (circumference - (circumference * readinessPct) / 100).toFixed(1);

  const openQuickCheckin = (preselectId?: number) => {
    const firstClean = cleanSuites[0]?.id ?? '';
    setSelectedCheckinSuiteId(preselectId ?? firstClean);
    setCheckinGuestName('');
    setCheckinNights(2);
    setCheckinPayment('Card on file');
    setCheckinModalOpen(true);
  };

  const openMoveModal = (fromId?: number) => {
    setMoveInitialFromId(fromId);
    setMoveModalOpen(true);
  };

  const handleQuickCheckinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = Number(selectedCheckinSuiteId);
    if (!id || !checkinGuestName.trim()) return;
    completeGuestCheckIn({
      suiteId: id,
      guestName: checkinGuestName.trim(),
      nights: Math.max(1, checkinNights),
      paymentMethod: checkinPayment,
      holdCollected: true,
    });
    setCheckinModalOpen(false);
  };

  const handleAddSuiteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(newSuiteNumber);
    if (!Number.isInteger(num) || num <= 0) {
      setAddSuiteError('Enter a valid suite number.');
      return;
    }
    const created = addSuite(num, newSuiteWing, newSuiteType, newSuiteNote.trim());
    if (!created) {
      setAddSuiteError(`Suite ${num} already exists.`);
      return;
    }
    setAddSuiteError('');
    setNewSuiteNumber('');
    setNewSuiteNote('');
    setAddModalOpen(false);
  };

  const handleAdd50Garage = () => {
    setRoomListError('');
    const { addedCount, skippedCount } = addGarageRooms50();
    const syncText = isAdmin ? 'Synced to your other devices.' : 'Saved locally (sign in to cloud sync across devices).';
    if (addedCount > 0) {
      const msg = `Added ${addedCount} Garage rooms (101–150, Standard Room · Clean).${
        skippedCount > 0 ? ` Skipped ${skippedCount} already listed.` : ' Sage Rd suites untouched.'
      } ${syncText}`;
      setRoomListFeedback(msg);
      setStatusBanner(msg);
    } else {
      setRoomListFeedback(`All 50 Garage rooms (101–150) are already on the list. Sage Rd suites remain untouched.`);
    }
  };

  const handleImportRooms = (mode: 'merge' | 'replace') => {
    setRoomListError('');
    const parsed = parseRoomListText(roomListText);
    if (parsed.length === 0) {
      setRoomListError('Paste at least one valid room line (e.g. "101, Standard Room, 69" or "101").');
      return;
    }
    const result = importRoomList(parsed, mode);
    const msg = `${mode === 'replace' ? 'Replaced' : 'Merged'} room list: ${result.addedCount} added, ${result.updatedCount} updated (${result.totalCount} total rooms).`;
    setRoomListFeedback(msg);
    setStatusBanner(msg);
    setRoomListText('');
  };

  const handleRoomFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setRoomListText(String(reader.result || ''));
      setRoomListError('');
    };
    reader.readAsText(file);
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-20 bg-light-surface/90 backdrop-blur-sm border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-headline text-headline-lg text-light-on-surface">Front desk</h1>
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container"
              >
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-light-secondary" />
                <span className="font-label text-label-sm whitespace-nowrap">Live sync</span>
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {visibleSuites.length} suites · {oyoViewOnly ? 'OYO Sage Rd view' : '3101 Sage Rd + Internal Ops'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
          {/* Search Input */}
          <div className="relative flex-1 sm:flex-initial">
            <AppIcon
              name="search"
              size={16}
              className="text-light-outline absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              placeholder="Suite #, guest, or note..."
              aria-label="Search suites"
              className="w-full sm:w-56 pl-9 pr-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant text-body-sm text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/25 focus:outline-none"
            />
          </div>

          <button
            type="button"
            aria-pressed={oyoViewOnly}
            onClick={() => setOyoViewOnly(prev => !prev)}
            title="Toggle between Internal Ops view and OYO-only view"
            className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded border transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0 ${
              oyoViewOnly
                ? 'bg-light-tertiary-container text-light-on-tertiary-container border-light-tertiary'
                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
            }`}
          >
            <AppIcon name={oyoViewOnly ? 'visibility_off' : 'visibility'} size={16} />
            <span className="font-label text-label-lg">
              {oyoViewOnly ? 'OYO View' : 'Internal View'}
            </span>
          </button>

          {!oyoViewOnly && (
            <button
              type="button"
              onClick={() => {
                setRoomListFeedback('');
                setRoomListError('');
                setRoomListModalOpen(true);
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
            >
              <AppIcon name="list_alt" size={16} />
              <span className="font-label text-label-lg">
                {hasCustomRoomList ? 'Replace list' : 'Load room list'}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openMoveModal()}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="swap_horiz" size={16} />
            <span className="font-label text-label-lg">Move Guest</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setAddSuiteError('');
              setAddModalOpen(true);
            }}
            className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low focus-visible:outline focus-visible:outline-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="add" size={16} />
            <span className="font-label text-label-lg">Add Suite</span>
          </button>

          <button
            type="button"
            onClick={() => openQuickCheckin()}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-light-primary transition-colors duration-state-change cursor-pointer shadow-sm whitespace-nowrap shrink-0"
          >
            <AppIcon name="key" size={17} />
            <span className="font-label text-label-lg">Quick Check-In</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="p-6 flex flex-col gap-5 focus:outline-none">
        {oyoViewOnly && (
          <div
            role="status"
            className="rounded-md border border-light-tertiary/30 bg-light-tertiary-container/60 text-light-on-tertiary-container px-4 py-2.5 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2">
              <AppIcon name="visibility_off" size={16} />
              <p className="font-body text-body-sm">
                <strong>OYO View active</strong> — Garage rooms and private internal transfer details are hidden.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOyoViewOnly(false)}
              className="font-label text-label-sm underline cursor-pointer whitespace-nowrap"
            >
              Switch to Internal View
            </button>
          </div>
        )}

        {statusBanner && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-md border border-light-secondary/35 bg-light-secondary-container/70 text-light-on-secondary-container px-4 py-2.5 flex items-center justify-between gap-3"
          >
            <p className="font-body text-body-sm">{statusBanner}</p>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setStatusBanner('')}
              className="inline-flex items-center justify-center w-7 h-7 rounded hover:bg-black/5 cursor-pointer shrink-0"
            >
              <AppIcon name="close" size={15} />
            </button>
          </div>
        )}

        {/* Property Atmospheric Header Strip */}
        <section
          aria-label="OYO Hotel & Apartments Houston Galleria overview"
          className="relative rounded-md overflow-hidden border border-light-outline-variant bg-[#18181B] shadow-sm"
        >
          <img
            src={PROPERTY_MEDIA.galleriaSkyline}
            alt="OYO Hotel & Apartments Houston Galleria courtyard and Uptown skyline"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#121316]/90 via-[#121316]/65 to-[#121316]/30" />
          <div className="relative z-10 px-6 py-4 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-xl">
              <p className="font-mono text-[11px] text-white/80 tracking-wide">
                OYO #90631 · 3101 Sage Rd · Houston Galleria, TX 77056
              </p>
              <h2 className="font-headline text-headline-lg text-white mt-0.5 text-balance">
                OYO Hotel &amp; Apartments Houston Galleria
              </h2>
              <p className="font-body text-body-sm text-white/85 mt-1">
                Evening shift operations · {allCounts.clean} suites clean &amp; sellable · {allCounts.occupied} occupied ·{' '}
                {allCounts.dirty + allCounts.cleaning} in turnover
              </p>
            </div>
            <div className="flex items-center gap-5 text-white">
              <div className="text-right">
                <p className="font-mono text-[11px] text-white/75">OCCUPANCY</p>
                <p className="font-headline text-headline-lg tabular-nums">{occPct}%</p>
              </div>
              <div className="w-px h-8 bg-white/25" />
              <div className="text-right">
                <p className="font-mono text-[11px] text-white/75">READY</p>
                <p className="font-headline text-headline-lg tabular-nums text-[#6CE09A]">{allCounts.clean}</p>
              </div>
            </div>
          </div>
        </section>

        {/* Top Readiness Gauge & Shift Strip */}
        <section aria-label="Check-in readiness" className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Readiness Gauge Card */}
          <article className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="relative w-16 h-16 shrink-0 flex items-center justify-center">
                  <svg viewBox="0 0 64 64" className="w-16 h-16 -rotate-90" aria-hidden="true">
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      className="text-light-surface-container-high"
                    />
                    <circle
                      cx="32"
                      cy="32"
                      r="26"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="6"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      className="text-light-secondary transition-all duration-surface-enter"
                    />
                  </svg>
                  <span className="absolute font-mono text-mono-md text-light-on-surface tabular-nums">
                    {readinessPct}%
                  </span>
                </div>
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">Check-in readiness</h2>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    <span className="font-mono tabular-nums text-light-on-surface font-semibold">
                      {allCounts.clean} of {visibleSuites.length}
                    </span>{' '}
                    suites ready to sell ·{' '}
                    <span className="font-mono tabular-nums text-light-error font-semibold">
                      {allCounts.dirty + allCounts.cleaning}
                    </span>{' '}
                    need turnover
                  </p>
                </div>
              </div>

              {/* Quick Status Summary */}
              <div className="flex flex-wrap items-center gap-4">
                <div className="text-right">
                  <p className="font-label text-label-sm uppercase text-light-outline">Occupancy</p>
                  <p className="font-headline text-headline-md text-light-tertiary tabular-nums">{occPct}%</p>
                </div>
                <div className="w-px h-8 bg-light-outline-variant" />
                <div className="text-right">
                  <p className="font-label text-label-sm uppercase text-light-outline">Ready to sell</p>
                  <p className="font-headline text-headline-md text-light-secondary tabular-nums">
                    {allCounts.clean}
                  </p>
                </div>
                <div className="w-px h-8 bg-light-outline-variant" />
                <div className="text-right">
                  <p className="font-label text-label-sm uppercase text-light-outline">Maint / DND</p>
                  <p className="font-headline text-headline-md text-status-maint tabular-nums">
                    {allCounts.maint}
                  </p>
                </div>
              </div>
            </div>

            {/* Segmented Turnover Bar */}
            <div className="flex flex-col gap-2">
              <div
                className="h-2.5 w-full rounded-full overflow-hidden flex bg-light-surface-container-high"
                role="img"
                aria-label="Suite status distribution"
              >
                <div
                  className="bg-light-secondary h-full transition-all duration-surface-enter"
                  style={{ width: `${(allCounts.clean / total) * 100}%` }}
                />
                <div
                  className="bg-status-cleaning h-full transition-all duration-surface-enter"
                  style={{ width: `${(allCounts.cleaning / total) * 100}%` }}
                />
                <div
                  className="bg-light-error h-full transition-all duration-surface-enter"
                  style={{ width: `${(allCounts.dirty / total) * 100}%` }}
                />
                <div
                  className="bg-light-tertiary h-full transition-all duration-surface-enter"
                  style={{ width: `${(allCounts.occupied / total) * 100}%` }}
                />
                <div
                  className="bg-status-maint h-full transition-all duration-surface-enter"
                  style={{ width: `${(allCounts.maint / total) * 100}%` }}
                />
              </div>
            </div>
          </article>

          {/* Today's Shift Snapshot */}
          <article className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-title-sm text-light-on-surface">Today&apos;s shift activity</h2>
              <span className="font-mono text-mono-sm text-light-secondary tabular-nums">PM SHIFT</span>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="p-2.5 rounded bg-light-surface-container-low">
                <p className="font-label text-label-sm text-light-on-surface-variant">Check-ins</p>
                <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-0.5">
                  {shiftCheckins}
                </p>
              </div>
              <div className="p-2.5 rounded bg-light-surface-container-low">
                <p className="font-label text-label-sm text-light-on-surface-variant">Check-outs</p>
                <p className="font-headline text-headline-md text-light-on-surface tabular-nums mt-0.5">
                  {shiftCheckouts}
                </p>
              </div>
              <div className="p-2.5 rounded bg-light-surface-container-low">
                <p className="font-label text-label-sm text-light-on-surface-variant">Turned</p>
                <p className="font-headline text-headline-md text-light-secondary tabular-nums mt-0.5">
                  {shiftTurned}
                </p>
              </div>
            </div>
          </article>
        </section>

        {/* Filter & Wing Bar */}
        <section aria-label="Board filters" className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Wing filter">
            {(
              [
                { key: 'all' as const, label: `All Wings (${visibleSuites.length})` },
                { key: '1-8' as const, label: 'Rooms 1–8' },
                { key: '9-16' as const, label: 'Rooms 9–16' },
                { key: '17-32' as const, label: 'Rooms 17–32' },
                ...(!oyoViewOnly && garageCount > 0
                  ? [{ key: 'garage' as const, label: `Garage (${garageCount})` }]
                  : []),
              ]
            ).map(w => {
              const selected = activeWing === w.key;
              return (
                <button
                  key={w.key}
                  type="button"
                  onClick={() => setActiveWing(w.key)}
                  className={`px-3.5 py-1.5 rounded font-label text-label-lg transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                    selected
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low'
                  }`}
                >
                  {w.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-pressed={walkInOnly}
              onClick={() => setWalkInOnly(prev => !prev)}
              className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded border transition-colors duration-state-change cursor-pointer whitespace-nowrap ${
                walkInOnly
                  ? 'bg-light-secondary-container text-light-on-secondary-container border-light-secondary'
                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low'
              }`}
            >
              <AppIcon name="bolt" size={16} duotone className="text-light-secondary" />
              <span className="font-label text-label-lg">Walk-In Ready Only</span>
            </button>
            <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums whitespace-nowrap">
              {filtered.length} / {visibleSuites.length} suites
            </span>
          </div>
        </section>

        {/* Empty Board Filter Banner */}
        {filtered.length === 0 && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-lowest px-5 py-4 flex flex-wrap items-center justify-between gap-3"
          >
            <p className="font-body text-body-md text-light-on-surface-variant">
              No suites match your active filters
              {searchTerm.trim() ? ` (“${searchTerm.trim()}”)` : ''}.
            </p>
            <button
              type="button"
              onClick={() => {
                setActiveWing('all');
                setWalkInOnly(false);
                setSearchTerm('');
              }}
              className="px-3.5 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer"
            >
              Reset Filters
            </button>
          </div>
        )}

        {/* Central Kanban Turnover Columns */}
        <section
          aria-label="Room turnover board"
          className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 items-start"
        >
          {COLUMNS.map(col => {
            const colSuites = filtered.filter(s => s.status === col.key);
            return (
              <div
                key={col.key}
                className="bg-light-surface-container-low border border-light-outline-variant rounded-md p-3 flex flex-col gap-3"
              >
                <header className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className={`w-2.5 h-2.5 rounded-full ${col.dotClass}`} />
                    <h3 className="font-headline text-title-sm text-light-on-surface">{col.title}</h3>
                  </div>
                  <span
                    className={`inline-flex items-center justify-center min-w-[24px] h-6 px-2 rounded-full ${col.badgeClass} font-mono text-mono-sm tabular-nums`}
                  >
                    {colSuites.length}
                  </span>
                </header>

                <div className="flex flex-col gap-2.5">
                  {colSuites.length === 0 ? (
                    <div className="rounded-md border border-dashed border-light-outline-variant bg-light-surface-container-lowest/60 px-3 py-5 text-center">
                      <p className="font-body text-body-sm text-light-outline">No matching suites</p>
                    </div>
                  ) : (
                    colSuites.map(s => {
                      const cfg = ACTION_CONFIG[s.status];
                      const menuOpen = openMenuSuiteId === s.id;
                      const side = getSuiteSide(s);
                      const guestLabel =
                        s.guestName || folios.find(f => f.id === s.id)?.guest;
                      return (
                        <article
                          key={s.id}
                          className="relative bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-outline rounded-md p-3.5 shadow-sm flex flex-col gap-2.5 transition-colors duration-state-change"
                        >
                          <header className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <h4 className="font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                                Suite {s.id}
                              </h4>
                              {!oyoViewOnly && side === 'garage' && (
                                <span className="px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant font-mono text-[10px] uppercase">
                                  Garage
                                </span>
                              )}
                            </div>
                            <button
                              type="button"
                              aria-label={`Change status for Suite ${s.id}`}
                              aria-expanded={menuOpen}
                              aria-haspopup="menu"
                              onClick={e => {
                                e.stopPropagation();
                                setOpenMenuSuiteId(menuOpen ? null : s.id);
                              }}
                              className="inline-flex items-center justify-center w-9 h-9 sm:w-7 sm:h-7 rounded text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer shrink-0"
                            >
                              <AppIcon name="more_horiz" size={16} />
                            </button>
                          </header>

                          <div>
                            <p className="font-body text-body-sm text-light-on-surface-variant">
                              {s.type} · {side === 'garage' ? 'Garage' : `Rm ${s.wing}`}
                            </p>
                            {s.status === 'occupied' && guestLabel && !s.note.includes(guestLabel) && (
                              <p className="font-label text-label-sm text-light-on-surface mt-1">
                                {guestLabel}
                              </p>
                            )}
                            {s.note && (
                              <p className="font-body text-label-sm text-light-primary mt-1">{s.note}</p>
                            )}
                            {!oyoViewOnly && s.internalNote && (
                              <p className="font-body text-[11px] text-light-tertiary mt-1 flex items-start gap-1">
                                <AppIcon name="visibility_off" size={12} className="shrink-0 mt-0.5" />
                                <span className="line-clamp-2">{s.internalNote}</span>
                              </p>
                            )}
                          </div>

                          <footer className="pt-1 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                if (s.status === 'clean') {
                                  openQuickCheckin(s.id);
                                } else {
                                  updateSuiteStatus(s.id, cfg.next);
                                }
                              }}
                              className={`px-2.5 py-1 rounded ${cfg.btnClass} font-label text-label-sm hover:opacity-90 transition-opacity duration-state-change cursor-pointer whitespace-nowrap`}
                            >
                              {cfg.label}
                            </button>
                            {s.status === 'clean' && (
                              <button
                                type="button"
                                onClick={() => openCheckInWithPrefill({ suiteId: s.id })}
                                className="font-mono text-mono-sm text-light-outline hover:text-light-primary cursor-pointer"
                              >
                                Full ID →
                              </button>
                            )}
                            {s.status === 'occupied' && (
                              <button
                                type="button"
                                onClick={() => openMoveModal(s.id)}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded border border-light-outline-variant text-light-on-surface-variant hover:text-light-primary hover:border-light-primary font-label text-label-sm cursor-pointer whitespace-nowrap"
                              >
                                <AppIcon name="swap_horiz" size={13} />
                                Move
                              </button>
                            )}
                          </footer>

                          {menuOpen && (
                            <div
                              role="menu"
                              onClick={e => e.stopPropagation()}
                              className="absolute right-3 top-10 z-30 w-44 rounded-md bg-light-surface-container-lowest border border-light-outline-variant shadow-lg p-1 flex flex-col gap-0.5"
                            >
                              {s.status === 'occupied' && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOpenMenuSuiteId(null);
                                    openMoveModal(s.id);
                                  }}
                                  className="w-full text-left px-2.5 py-1.5 rounded text-body-sm text-light-primary font-medium hover:bg-light-surface-container-low cursor-pointer flex items-center gap-1.5 border-b border-light-outline-variant mb-0.5"
                                >
                                  <AppIcon name="swap_horiz" size={14} />
                                  Move / Transfer
                                </button>
                              )}
                              {COLUMNS.map(st => (
                                <button
                                  key={st.key}
                                  type="button"
                                  onClick={() => {
                                    updateSuiteStatus(s.id, st.key);
                                    setOpenMenuSuiteId(null);
                                  }}
                                  className={`w-full text-left px-2.5 py-1.5 rounded text-body-sm cursor-pointer ${
                                    s.status === st.key
                                      ? 'bg-light-surface-container font-semibold text-light-primary'
                                      : 'text-light-on-surface hover:bg-light-surface-container-low'
                                  }`}
                                >
                                  {st.title}
                                </button>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </section>
      </main>

      {/* Quick Check-In Modal */}
      <Modal
        open={checkinModalOpen}
        onClose={() => setCheckinModalOpen(false)}
        labelledBy="checkin-modal-title"
      >
        <header className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="checkin-modal-title" className="font-headline text-headline-md text-light-on-surface">
              Quick Check-In
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Assign a clean, ready suite at 3101 Sage Rd.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setCheckinModalOpen(false)}
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer"
          >
            <AppIcon name="close" size={17} />
          </button>
        </header>

        <form onSubmit={handleQuickCheckinSubmit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="checkin-suite-select" className="font-label text-label-lg text-light-on-surface">
              Select ready suite
            </label>
            <select
              id="checkin-suite-select"
              value={selectedCheckinSuiteId}
              onChange={e => setSelectedCheckinSuiteId(Number(e.target.value))}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            >
              {cleanSuites.length === 0 ? (
                <option value="">No clean suites available</option>
              ) : (
                cleanSuites.map(s => (
                  <option key={s.id} value={s.id}>
                    Suite {s.id} · {s.type} (Rooms {s.wing})
                  </option>
                ))
              )}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="checkin-guest-name" className="font-label text-label-lg text-light-on-surface">
              Guest name
            </label>
            <input
              id="checkin-guest-name"
              type="text"
              required
              autoComplete="name"
              value={checkinGuestName}
              onChange={e => setCheckinGuestName(e.target.value)}
              placeholder="e.g. Elena Martinez"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="checkin-nights" className="font-label text-label-lg text-light-on-surface">
                Nights
              </label>
              <input
                id="checkin-nights"
                type="number"
                min={1}
                max={30}
                value={checkinNights}
                onChange={e => setCheckinNights(Number(e.target.value))}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="checkin-payment" className="font-label text-label-lg text-light-on-surface">
                Payment
              </label>
              <select
                id="checkin-payment"
                value={checkinPayment}
                onChange={e => setCheckinPayment(e.target.value)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                <option value="Card on file">Card on file</option>
                <option value="Cash + $50 Deposit">Cash deposit</option>
                <option value="OTA Prepaid">OTA Prepaid</option>
              </select>
            </div>
          </div>

          <footer className="flex items-center justify-between gap-2 pt-3 border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => {
                setCheckinModalOpen(false);
                openCheckInWithPrefill({
                  suiteId: Number(selectedCheckinSuiteId) || undefined,
                  guestName: checkinGuestName || undefined,
                  nights: checkinNights,
                });
              }}
              className="text-body-sm font-label text-light-primary hover:underline cursor-pointer"
            >
              Open full ID verification
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCheckinModalOpen(false)}
                className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={cleanSuites.length === 0}
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 font-label text-label-lg cursor-pointer"
              >
                Confirm Check-In
              </button>
            </div>
          </footer>
        </form>
      </Modal>

      {/* Add Suite Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        labelledBy="add-suite-title"
      >
        <header className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2 id="add-suite-title" className="font-headline text-headline-md text-light-on-surface">
              Add Suite
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Register an additional unit to OYO #90631 inventory.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setAddModalOpen(false)}
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer"
          >
            <AppIcon name="close" size={17} />
          </button>
        </header>

        <form onSubmit={handleAddSuiteSubmit} className="flex flex-col gap-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-suite-num" className="font-label text-label-lg text-light-on-surface">
                Suite #
              </label>
              <input
                id="new-suite-num"
                type="number"
                min={1}
                required
                value={newSuiteNumber}
                onChange={e => setNewSuiteNumber(e.target.value)}
                placeholder="e.g. 33"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <label htmlFor="new-suite-wing" className="font-label text-label-lg text-light-on-surface">
                Wing
              </label>
              <select
                id="new-suite-wing"
                value={newSuiteWing}
                onChange={e => setNewSuiteWing(e.target.value as WingId)}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
              >
                <option value="1-8">Rooms 1–8 (OYO)</option>
                <option value="9-16">Rooms 9–16 (OYO)</option>
                <option value="17-32">Rooms 17–32 (OYO)</option>
                {!oyoViewOnly && <option value="garage">Garage (101–150)</option>}
              </select>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-suite-type" className="font-label text-label-lg text-light-on-surface">
              Suite type
            </label>
            <select
              id="new-suite-type"
              value={newSuiteType}
              onChange={e => setNewSuiteType(e.target.value)}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
            >
              <option value="Standard Room">Standard Room ($69/night)</option>
              <option value="1BR Queen Suite">1BR Queen Suite ($79/night)</option>
              <option value="Studio Queen Suite">Studio Queen Suite ($69/night)</option>
              <option value="2-Queen Suite">2-Queen Suite ($89/night)</option>
              <option value="2BR 2-Queen Suite">2BR 2-Queen Suite ($94/night)</option>
              <option value="Accessible Queen Suite">Accessible Queen Suite ($79/night)</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="new-suite-note" className="font-label text-label-lg text-light-on-surface">
              Optional note
            </label>
            <input
              id="new-suite-note"
              type="text"
              value={newSuiteNote}
              onChange={e => setNewSuiteNote(e.target.value)}
              placeholder="e.g. Ground floor near lobby"
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
            />
          </div>

          {addSuiteError && (
            <p role="alert" className="font-body text-body-sm text-light-error">
              {addSuiteError}
            </p>
          )}

          <footer className="flex items-center justify-end gap-2 pt-3 border-t border-light-outline-variant">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="px-4 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
            >
              Add Suite
            </button>
          </footer>
        </form>
      </Modal>

      {/* Load / Replace Room List Modal */}
      <Modal
        open={roomListModalOpen}
        onClose={() => setRoomListModalOpen(false)}
        labelledBy="room-list-modal-title"
        maxWidthClass="max-w-lg"
      >
        <header className="flex items-start justify-between gap-4 mb-5">
          <div>
            <h2
              id="room-list-modal-title"
              className="font-headline text-headline-md text-light-on-surface"
            >
              {hasCustomRoomList ? 'Replace list' : 'Load room list'}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Add the 50 Garage rooms or import your full room list. Syncs across signed-in devices.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setRoomListModalOpen(false)}
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low cursor-pointer shrink-0"
          >
            <AppIcon name="close" size={17} />
          </button>
        </header>

        <div className="flex flex-col gap-5">
          {/* Quick Garage 50-Room Expansion */}
          <section className="rounded-md border border-light-outline-variant bg-light-surface-container-low p-4 flex flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-headline text-title-sm text-light-on-surface">
                  Garage expansion (50 rooms · 101–150)
                </h3>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
                  Adds only rooms not already on the list so your Sage Rd suites stay as they are.
                  Rooms start as <strong>Standard Room</strong> and <strong>Clean</strong> until you
                  import the real list.
                </p>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant whitespace-nowrap tabular-nums">
                {garageCount} / 50 loaded
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleAdd50Garage}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer shadow-sm"
              >
                <AppIcon name="add" size={17} />
                Add 50 rooms
              </button>
              <span className="font-body text-[12px] text-light-outline">
                {isAdmin ? 'Cloud sync active' : 'Local save · sign in to sync devices'}
              </span>
            </div>
          </section>

          {/* Import / Replace Custom Room List */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="room-list-import-text"
                className="font-label text-label-lg text-light-on-surface"
              >
                Import CSV or room list
              </label>
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-sm cursor-pointer">
                <AppIcon name="upload" size={14} />
                Upload .csv / .txt
                <input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleRoomFileUpload}
                  className="sr-only"
                />
              </label>
            </div>

            <textarea
              id="room-list-import-text"
              rows={5}
              value={roomListText}
              onChange={e => {
                setRoomListText(e.target.value);
                setRoomListError('');
              }}
              placeholder={'101, Standard Room, 69, garage\n102, 2-Queen Suite, 89, garage\n103, Studio Queen Suite, 69, garage'}
              className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 font-mono text-[12px] text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
            <p className="font-body text-[12px] text-light-on-surface-variant">
              One room per line: <span className="font-mono">Room#, Type, Rate, Side (oyo|garage)</span>. Only Room# is required.
            </p>

            {roomListError && (
              <p role="alert" className="font-body text-body-sm text-light-error">
                {roomListError}
              </p>
            )}
            {roomListFeedback && (
              <p role="status" aria-live="polite" className="font-body text-body-sm text-light-secondary">
                {roomListFeedback}
              </p>
            )}

            <footer className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={() => setRoomListModalOpen(false)}
                className="px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleImportRooms('merge')}
                className="px-3.5 py-2 rounded border border-light-primary text-light-primary bg-light-surface-container-lowest hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer"
              >
                Merge Missing
              </button>
              <button
                type="button"
                onClick={() => handleImportRooms('replace')}
                className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
              >
                Replace List
              </button>
            </footer>
          </section>
        </div>
      </Modal>

      {/* Move / Transfer Guest Modal */}
      <MoveGuestModal
        open={moveModalOpen}
        onClose={() => setMoveModalOpen(false)}
        initialFromSuiteId={moveInitialFromId}
        onMoved={msg => setStatusBanner(msg)}
        onOpenRoomList={() => {
          setRoomListFeedback('');
          setRoomListError('');
          setRoomListModalOpen(true);
        }}
      />
    </div>
  );
};
