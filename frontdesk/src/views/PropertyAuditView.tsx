import React, { useState } from 'react';
import { AppIcon, IconBadge } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { useProperty } from '../context/PropertyContext';
import { getSuiteSide } from '../lib/folioMath';

export const PropertyAuditView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const {
    oyoViewOnly,
    setOyoViewOnly,
    auditEvents,
    internalTransfers,
    auditPosted,
    postNightAudit,
    shiftCollected,
    shiftCardCollected,
    shiftCashCollected,
    suites,
  } = useProperty();

  const [activeFilter, setActiveFilter] = useState<'all' | 'exception' | 'verified'>('all');
  const [checks, setChecks] = useState([true, true, true, true, true]);
  const [packetFeedback, setPacketFeedback] = useState('');
  const [auditWarning, setAuditWarning] = useState('');

  const allChecked = checks.every(Boolean);

  const handlePostAudit = () => {
    if (!allChecked) {
      setAuditWarning('Complete all 5 Night Audit sign-off items before posting.');
      return;
    }
    setAuditWarning('');
    postNightAudit();
  };

  const visibleSuites = oyoViewOnly
    ? suites.filter(s => getSuiteSide(s) === 'oyo')
    : suites;
  const oyoSuites = suites.filter(s => getSuiteSide(s) === 'oyo');
  const visibleAuditEvents = oyoViewOnly
    ? auditEvents.filter(e => !e.internalOnly)
    : auditEvents;

  const exceptionEvents = visibleAuditEvents.filter(e => e.state === 'exception');
  const exceptionCount = exceptionEvents.length;
  const verifiedCount = visibleAuditEvents.filter(e => e.state === 'verified').length;
  const occupiedCount = visibleSuites.filter(s => s.status === 'occupied').length;
  const occPct = Math.round((occupiedCount / (visibleSuites.length || 1)) * 100);
  const revPar = Number(((occupiedCount / (visibleSuites.length || 1)) * 84.02).toFixed(2));
  const accruedTax = Number((shiftCollected - shiftCollected / 1.17).toFixed(2));

  const filtered = visibleAuditEvents.filter(ev => {
    if (activeFilter === 'exception') return ev.state === 'exception';
    if (activeFilter === 'verified') return ev.state === 'verified';
    return true;
  });

  // OYO Audit Packet strictly omits internal-only events & private cross-side transfer records
  const handleDownloadPacket = () => {
    const oyoOccupied = oyoSuites.filter(s => s.status === 'occupied').length;
    const oyoOccPct = Math.round((oyoOccupied / (oyoSuites.length || 1)) * 100);
    const payload = {
      property: 'OYO Hotel & Apartments Houston Galleria (#90631) · 3101 Sage Rd, Houston, TX 77056',
      businessDate: 'Sat, Dec 5, 2026',
      dailyRevenue: Number(shiftCollected.toFixed(2)),
      cardBatch: Number(shiftCardCollected.toFixed(2)),
      cashDrawer: Number(shiftCashCollected.toFixed(2)),
      occupancyPct: oyoOccPct,
      auditPosted,
      events: auditEvents.filter(e => !e.internalOnly),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sagekey-90631-night-audit-dec5.json';
    a.click();
    URL.revokeObjectURL(url);
    setPacketFeedback('OYO audit packet downloaded (internal-only transfers omitted).');
  };

  const handleDownloadInternalLog = () => {
    const payload = {
      scope: 'Internal Operations Data · Confidential (Not shared with OYO)',
      exportedAt: new Date().toISOString(),
      transferCount: internalTransfers.length,
      transfers: internalTransfers,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'internal-transfer-log-90631.json';
    a.click();
    URL.revokeObjectURL(url);
    setPacketFeedback('Internal transfer log downloaded (internal-transfer-log-90631.json).');
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-headline text-headline-lg text-light-on-surface">Property audit</h1>
              <span
                role="status"
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
                  auditPosted
                    ? 'bg-light-secondary-container text-light-on-secondary-container'
                    : 'bg-status-cleaning-bg text-status-cleaning'
                }`}
              >
                {auditPosted ? 'Posted · Dec 5' : 'Ready to post'}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Night audit, revenue reconciliation &amp; compliance log · OYO #90631
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            aria-pressed={oyoViewOnly}
            onClick={() => setOyoViewOnly(prev => !prev)}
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
          <button
            type="button"
            onClick={handleDownloadPacket}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="download" size={17} />
            <span className="font-label text-label-lg">Audit Packet</span>
          </button>
          <button
            type="button"
            onClick={handlePostAudit}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer shadow-sm whitespace-nowrap shrink-0"
          >
            <AppIcon name="fact_check" size={17} />
            <span className="font-label text-label-lg">
              {auditPosted ? 'Night Audit Posted' : 'Post Night Audit'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="p-6 flex flex-col gap-6 focus:outline-none">
        {/* Audit KPI Strip */}
        <section aria-label="Night audit metrics" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Daily revenue</p>
              <IconBadge name="payments" tone="emerald" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              ${shiftCollected.toFixed(2)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              ADR $84.02 · RevPAR ${revPar.toFixed(2)} · {occPct}% occ
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Drawer variance</p>
              <IconBadge name="balance" tone="emerald" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-secondary tabular-nums">$0.00</p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Cash ${shiftCashCollected.toFixed(2)} · Card batch ${shiftCardCollected.toFixed(2)}
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Exceptions</p>
              <IconBadge name="rule" tone="amber" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-status-cleaning tabular-nums">
              {exceptionCount} items
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant truncate">
              {exceptionEvents.length > 0
                ? exceptionEvents
                    .slice(0, 2)
                    .map(e => e.area)
                    .join(' · ')
                : 'No open exceptions'}
            </p>
          </article>
        </section>

        {/* Audit Log + Night Audit Sign-Off Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Audit Trail Table */}
          <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Audit filter">
                {(
                  [
                    { key: 'all', label: `All Events (${visibleAuditEvents.length})` },
                    { key: 'exception', label: `Exceptions (${exceptionCount})` },
                    { key: 'verified', label: `Verified (${verifiedCount})` },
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
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">DEC 5 LEDGER</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Time</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Area</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Audit Event</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Actor</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline text-right">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filtered.map((ev, idx) => (
                    <tr key={`${ev.time}-${ev.area}-${idx}`} className="hover:bg-light-surface-container-low">
                      <td className="px-3 py-3 font-mono text-mono-sm text-light-outline tabular-nums whitespace-nowrap">
                        {ev.time}
                      </td>
                      <td className="px-3 py-3 font-label text-label-lg text-light-on-surface whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {ev.area}
                          {!oyoViewOnly && ev.internalOnly && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-light-tertiary-container text-light-on-tertiary-container font-mono text-[10px] uppercase">
                              <AppIcon name="visibility_off" size={10} />
                              Internal
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-body text-body-sm text-light-on-surface">{ev.event}</td>
                      <td className="px-3 py-3 font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                        {ev.actor}
                      </td>
                      <td className="px-3 py-3 text-right">
                        {ev.state === 'verified' ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap">
                            Verified
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-status-cleaning-bg text-status-cleaning font-label text-label-sm whitespace-nowrap">
                            Review
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Night Audit Checklist & Sign-Off */}
          <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-5">
            <header className="pb-3 border-b border-light-outline-variant">
              <h2 className="font-headline text-headline-md text-light-on-surface">Night audit sign-off</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                Business date: Sat, Dec 5, 2026
              </p>
            </header>

            <div className="flex flex-col gap-3">
              {[
                `${occupiedCount} occupied suites matched to active folios`,
                `Card terminal batch settled ($${shiftCardCollected.toFixed(2)})`,
                `PM cash drawer counted ($${shiftCashCollected.toFixed(2)} · $0.00 var)`,
                `Houston & TX occupancy tax accrued ($${accruedTax.toFixed(2)})`,
                'After-hours door QR & security active',
              ].map((label, i) => (
                <label key={i} className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={checks[i]}
                    onChange={e => {
                      setAuditWarning('');
                      setChecks(prev => prev.map((v, idx) => (idx === i ? e.target.checked : v)));
                    }}
                    className="mt-0.5 rounded border-light-outline text-light-secondary focus:ring-light-secondary"
                  />
                  <span className="font-body text-body-sm text-light-on-surface">{label}</span>
                </label>
              ))}
            </div>

            <div className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
              <button
                type="button"
                onClick={handlePostAudit}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer shadow-sm"
              >
                <AppIcon name="lock" size={17} />
                <span className="font-label text-label-lg">
                  {auditPosted ? 'Night Audit Posted' : 'Post Night Audit'}
                </span>
              </button>
              {auditWarning && (
                <p role="alert" className="font-body text-body-sm text-light-error text-center">
                  {auditWarning}
                </p>
              )}
              {auditPosted && (
                <p role="status" aria-live="polite" className="font-body text-body-sm text-light-secondary text-center">
                  Night audit posted for Dec 5, 2026.
                </p>
              )}
              {packetFeedback && (
                <p role="status" aria-live="polite" className="font-body text-body-sm text-light-secondary text-center">
                  {packetFeedback}
                </p>
              )}
            </div>
          </aside>
        </section>

        {/* Internal Transfer Log — Hidden in OYO View */}
        {!oyoViewOnly && (
          <section
            aria-label="Internal guest transfer log"
            className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden flex flex-col"
          >
            <header className="p-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Internal Transfer Log
                  </h2>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-label text-label-sm">
                    <AppIcon name="visibility_off" size={12} />
                    Hidden from OYO
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                  Permanent record of cross-side and private guest transfers across OYO Sage Rd and Garage wings.
                </p>
              </div>
              <button
                type="button"
                onClick={handleDownloadInternalLog}
                disabled={internalTransfers.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-45 font-label text-label-lg cursor-pointer whitespace-nowrap"
              >
                <AppIcon name="download" size={16} />
                Download Internal Data
              </button>
            </header>

            {internalTransfers.length === 0 ? (
              <div className="p-6 text-center">
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  No guest transfers logged yet. Use <strong>Move Guest</strong> on Front Desk or Cash &amp; Folios to transfer a guest between OYO and Garage suites.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                      <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Time</th>
                      <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Guest</th>
                      <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Route</th>
                      <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Reason / Note</th>
                      <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline text-right">
                        Matched Balance
                      </th>
                      <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline text-right">
                        Visibility
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {internalTransfers.map(tr => (
                      <tr key={tr.id} className="hover:bg-light-surface-container-low">
                        <td className="px-4 py-3 font-mono text-mono-sm text-light-outline whitespace-nowrap">
                          {tr.time}
                        </td>
                        <td className="px-4 py-3 font-label text-label-lg text-light-on-surface whitespace-nowrap">
                          {tr.guestName}
                        </td>
                        <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface whitespace-nowrap">
                          Suite {tr.fromSuiteId} ({tr.fromSide.toUpperCase()}) → Suite {tr.toSuiteId} (
                          {tr.toSide.toUpperCase()})
                        </td>
                        <td className="px-4 py-3 font-body text-body-sm text-light-on-surface-variant">
                          {tr.reason || '—'}
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-mono-sm text-light-primary tabular-nums whitespace-nowrap">
                          ${tr.amountTransferred.toFixed(2)}
                          {tr.holdTransferred ? ' + $50 hold' : ''}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {tr.internalOnly ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-light-tertiary-container text-light-on-tertiary-container font-label text-label-sm">
                              <AppIcon name="visibility_off" size={11} />
                              Private / Internal
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                              Standard
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
};
