import React, { useState } from 'react';
import { AppIcon, IconBadge } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { useProperty } from '../context/PropertyContext';

import { buildSuiteQrUrl } from '../lib/qrLinks';

export const ReservationsView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const {
    suites,
    reservations,
    assignReservationSuite,
    openCheckInWithPrefill,
    navigate,
    setSelectedFolioId,
  } = useProperty();

  const [activeFilter, setActiveFilter] = useState<'arrivals' | 'inhouse' | 'unassigned'>('arrivals');
  const [selectedId, setSelectedId] = useState<string>('OYO-8412');
  const [feedback, setFeedback] = useState<string>('');
  const [otaSyncMsg, setOtaSyncMsg] = useState<string>('OTA sync active');

  const arrivalsCount = reservations.filter(r => r.group === 'arrivals').length;
  const inhouseCount = reservations.filter(r => r.group === 'inhouse').length;
  const unassignedCount = reservations.filter(r => r.suiteState === 'unassigned').length;
  const occupiedCount = suites.filter(s => s.status === 'occupied').length;
  const occPct = Math.round((occupiedCount / (suites.length || 1)) * 100);

  const filtered = reservations.filter(r => {
    if (activeFilter === 'arrivals') return r.group === 'arrivals';
    if (activeFilter === 'inhouse') return r.group === 'inhouse';
    if (activeFilter === 'unassigned') return r.suiteState === 'unassigned';
    return true;
  });

  const current = reservations.find(x => x.id === selectedId) || reservations[0];

  const handleSyncOta = () => {
    setOtaSyncMsg('Synced just now');
    setFeedback('Expedia, Booking.com, and OYO Direct inventory synchronized.');
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-headline text-headline-lg text-light-on-surface">Reservations</h1>
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container"
              >
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-light-secondary" />
                <span className="font-label text-label-sm whitespace-nowrap">{otaSyncMsg}</span>
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Arrivals, departures &amp; suite assignments · OYO #90631
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleSyncOta}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="sync" size={17} />
            <span className="font-label text-label-lg">Sync OTAs</span>
          </button>
          <button
            type="button"
            onClick={() => openCheckInWithPrefill({ channel: 'Walk-In' })}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change shadow-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="add" size={17} />
            <span className="font-label text-label-lg">New Walk-In</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="p-6 flex flex-col gap-6 focus:outline-none">
        {/* Schedule KPI Strip */}
        <section aria-label="Reservations summary" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Arriving today</p>
              <IconBadge name="flight_land" tone="crimson" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {arrivalsCount} arrivals
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {Math.max(0, arrivalsCount - unassignedCount)} assigned · {unassignedCount} awaiting suite assignment
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">In-house stays</p>
              <IconBadge name="hotel" tone="navy" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-tertiary tabular-nums">
              {occupiedCount} occupied
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {occPct}% occupancy · {inhouseCount} tracked reservation{inhouseCount === 1 ? '' : 's'}
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Departures</p>
              <IconBadge name="logout" tone="emerald" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-secondary tabular-nums">4 check-outs</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              11:00 AM standard · 1 late 1:00 PM
            </p>
          </article>
        </section>

        {/* Reservations Table + Inspector Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Arrival & Stay Schedule */}
          <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Reservation filter">
                {(
                  [
                    { key: 'arrivals', label: `Arrivals (${arrivalsCount})` },
                    { key: 'inhouse', label: `In-House (${inhouseCount})` },
                    { key: 'unassigned', label: `Unassigned (${unassignedCount})` },
                  ] as const
                ).map(tab => {
                  const on = activeFilter === tab.key;
                  return (
                    <button
                      key={tab.key}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      onClick={() => setActiveFilter(tab.key)}
                      className={`px-3 py-1.5 rounded font-label text-label-lg cursor-pointer whitespace-nowrap ${
                        on
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-low text-light-on-surface-variant hover:bg-light-surface-container'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">DEC 5–6</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Guest</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Stay</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Channel</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Suite</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center font-body text-body-sm text-light-outline">
                        No reservations match this filter.
                      </td>
                    </tr>
                  ) : (
                    filtered.map(r => {
                      const isSel = r.id === selectedId;
                      return (
                        <tr
                          key={r.id}
                          tabIndex={0}
                          aria-selected={isSel}
                          onClick={() => {
                            setSelectedId(r.id);
                            setFeedback('');
                          }}
                          onKeyDown={e => {
                            if (e.target !== e.currentTarget) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedId(r.id);
                              setFeedback('');
                            }
                          }}
                          className={`${
                            isSel ? 'bg-light-surface-container-low' : 'hover:bg-light-surface-container-low'
                          } cursor-pointer transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-light-primary focus-visible:-outline-offset-2`}
                        >
                          <td className="px-3 py-3">
                            <p className="font-label text-label-lg text-light-on-surface whitespace-nowrap">
                              {r.guest}
                            </p>
                            <p className="font-mono text-mono-sm text-light-outline whitespace-nowrap">#{r.id}</p>
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-mono text-mono-sm text-light-on-surface tabular-nums whitespace-nowrap">
                              {r.dates}
                            </p>
                            <p className="font-body text-label-sm text-light-outline whitespace-nowrap">
                              {r.nights} night{r.nights > 1 ? 's' : ''}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-body text-body-sm text-light-on-surface whitespace-nowrap">
                              {r.channel}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            {r.suiteState === 'ready' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap">
                                {r.suite}
                              </span>
                            ) : r.suiteState === 'dirty' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm whitespace-nowrap">
                                {r.suite}
                              </span>
                            ) : r.suiteState === 'occupied' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-label text-label-sm whitespace-nowrap">
                                {r.suite}
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-status-cleaning-bg text-status-cleaning font-label text-label-sm whitespace-nowrap">
                                Unassigned
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right" onClick={e => e.stopPropagation()}>
                            {r.suiteState === 'unassigned' ? (
                              <button
                                type="button"
                                onClick={() => {
                                  assignReservationSuite(r.id);
                                  setSelectedId(r.id);
                                }}
                                className="px-2.5 py-1 rounded bg-status-cleaning-bg text-status-cleaning font-label text-label-sm whitespace-nowrap cursor-pointer"
                              >
                                Assign
                              </button>
                            ) : r.group === 'arrivals' ? (
                              <button
                                type="button"
                                onClick={() =>
                                  openCheckInWithPrefill({
                                    suiteId: r.suiteId,
                                    guestName: r.guest,
                                    nights: r.nights,
                                    channel: r.channel,
                                  })
                                }
                                className="inline-block px-2.5 py-1 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap cursor-pointer"
                              >
                                Check In
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  if (r.suiteId) setSelectedFolioId(r.suiteId);
                                  navigate('cash-folios');
                                }}
                                className="inline-block px-2.5 py-1 rounded bg-light-surface-container text-light-on-surface font-label text-label-sm whitespace-nowrap cursor-pointer"
                              >
                                Folio
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Reservation Inspector & Pre-Arrival QR */}
          {current && (
            <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-5">
              <header className="flex items-start justify-between gap-2 pb-3 border-b border-light-outline-variant">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">{current.guest}</h2>
                  <p className="font-mono text-mono-sm text-light-primary tabular-nums mt-0.5">
                    #{current.id} · {current.channel}
                  </p>
                </div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap">
                  {current.suiteState === 'ready'
                    ? 'Suite Ready'
                    : current.suiteState === 'dirty'
                    ? 'Needs Clean'
                    : current.suiteState === 'occupied'
                    ? 'In-House'
                    : 'Unassigned'}
                </span>
              </header>

              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Dates</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {current.dates} ({current.nights}n)
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Room type</span>
                  <span className="font-body text-body-sm text-light-on-surface">{current.roomType}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Assigned suite</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">{current.suite}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Estimated total</span>
                  <span className="font-mono text-mono-md text-light-on-surface tabular-nums">{current.total}</span>
                </div>
              </div>

              <div className="p-3 rounded bg-light-surface-container-low">
                <p className="font-label text-label-sm uppercase text-light-outline">Arrival notes</p>
                <p className="font-body text-body-sm text-light-on-surface mt-1">{current.note}</p>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    openCheckInWithPrefill({
                      suiteId: current.suiteId,
                      guestName: current.guest,
                      nights: current.nights,
                      channel: current.channel,
                    })
                  }
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change shadow-sm cursor-pointer"
                >
                  <AppIcon name="key" size={17} />
                  <span className="font-label text-label-lg">Open Check-In &amp; ID</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const url = buildSuiteQrUrl(current.suiteId ?? 'arrival');
                    navigator.clipboard?.writeText(url).catch(() => {});
                    setFeedback(`Pre-arrival QR link copied for ${current.guest}: ${url}`);
                  }}
                  className="w-full px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer"
                >
                  Copy Pre-Arrival QR Link
                </button>
                {feedback && (
                  <p role="status" aria-live="polite" className="font-body text-body-sm text-light-secondary text-center">
                    {feedback}
                  </p>
                )}
              </div>
            </aside>
          )}
        </section>
      </main>
    </div>
  );
};
