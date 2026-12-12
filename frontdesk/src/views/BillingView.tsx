import React, { useEffect, useState } from 'react';
import { AppIcon, IconBadge } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { Modal } from '../components/Modal';
import { MoveGuestModal } from '../components/MoveGuestModal';
import { useProperty } from '../context/PropertyContext';
import { calcFolio, getSuiteSide } from '../lib/folioMath';

export const BillingView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const {
    oyoViewOnly,
    setOyoViewOnly,
    suites,
    folios,
    selectedFolioId,
    setSelectedFolioId,
    shiftCollected,
    shiftCardCollected,
    shiftCashCollected,
    processFolioPayment,
    releaseFolioHold,
    drawerClosed,
    closeDrawer,
    openCheckInWithPrefill,
  } = useProperty();

  const [activeFilter, setActiveFilter] = useState<'all' | 'due' | 'settled'>('all');
  const [tender, setTender] = useState('Card Terminal (Chip / Tap)');
  const [feedback, setFeedback] = useState('');
  const [closeoutModalOpen, setCloseoutModalOpen] = useState(false);
  const [moveModalOpen, setMoveModalOpen] = useState(false);

  const visibleFolios = oyoViewOnly
    ? folios.filter(f => {
        if (f.side) return f.side === 'oyo';
        const suite = suites.find(s => s.id === f.id);
        return getSuiteSide(suite) === 'oyo';
      })
    : folios;

  const selectedFolio =
    visibleFolios.find(x => x.id === selectedFolioId) || visibleFolios[0] || folios[0];
  const selectedSuite = suites.find(s => s.id === selectedFolio?.id);
  const inspectorCalc = calcFolio(selectedFolio);

  const [payAmount, setPayAmount] = useState<string>(inspectorCalc.balance.toFixed(2));

  useEffect(() => {
    setPayAmount(inspectorCalc.balance.toFixed(2));
  }, [selectedFolio?.id, inspectorCalc.balance]);

  let openTotal = 0;
  let openCount = 0;
  let activeHolds = 0;
  let activeHoldSuites = 0;
  visibleFolios.forEach(f => {
    const { balance } = calcFolio(f);
    if (balance > 0) {
      openTotal += balance;
      openCount += 1;
    }
    if (f.hold) {
      activeHolds += 50;
      activeHoldSuites += 1;
    }
  });

  const filtered = visibleFolios.filter(f => {
    const { balance } = calcFolio(f);
    if (activeFilter === 'due') return balance > 0;
    if (activeFilter === 'settled') return balance === 0;
    return true;
  });

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Math.max(0, Number(payAmount || 0));
    if (amt <= 0) return;
    processFolioPayment(selectedFolio.id, amt, tender);
    setFeedback(`Collected $${amt.toFixed(2)} for Suite ${selectedFolio.id}.`);
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                Billing &amp; payment processing
              </h1>
              <span
                role="status"
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
                  drawerClosed
                    ? 'bg-light-surface-container text-light-on-surface-variant'
                    : 'bg-light-secondary-container text-light-on-secondary-container'
                }`}
              >
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full ${
                    drawerClosed ? 'bg-light-outline' : 'bg-light-secondary'
                  }`}
                />
                {drawerClosed ? 'Drawer closed' : 'Drawer open'}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Cash &amp; Folios · OYO #90631 · PM Shift ledger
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
            onClick={() => setCloseoutModalOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="point_of_sale" size={17} />
            <span className="font-label text-label-lg">Shift Closeout</span>
          </button>
          <button
            type="button"
            onClick={() => openCheckInWithPrefill({})}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change shadow-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="add_card" size={17} />
            <span className="font-label text-label-lg">New Check-In Folio</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="p-6 flex flex-col gap-6 focus:outline-none">
        {/* Shift Financial KPI Strip */}
        <section aria-label="Shift financial summary" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Shift collected</p>
              <IconBadge name="payments" tone="emerald" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              ${shiftCollected.toFixed(2)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
              Card ${shiftCardCollected.toFixed(2)} · Cash ${shiftCashCollected.toFixed(2)}
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Open balances</p>
              <IconBadge name="account_balance_wallet" tone="crimson" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-primary tabular-nums">
              ${openTotal.toFixed(2)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {openCount} occupied suite{openCount === 1 ? '' : 's'} with balance due
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Active deposit holds</p>
              <IconBadge name="lock" tone="navy" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-tertiary tabular-nums">
              ${activeHolds.toFixed(2)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {activeHoldSuites} occupied suites × $50.00 hold
            </p>
          </article>
        </section>

        {/* Folios Ledger + Payment Terminal Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Suite Folios Table */}
          <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Folio status filter">
                {(
                  [
                    { key: 'all', label: `All Folios (${visibleFolios.length})` },
                    { key: 'due', label: 'Balance Due' },
                    { key: 'settled', label: 'Settled' },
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
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">OCCUPIED SUITES</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Suite</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Guest &amp; Stay</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Payment</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline text-right">
                      Balance
                    </th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline text-right">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filtered.map(f => {
                    const { balance } = calcFolio(f);
                    const isSelected = f.id === selectedFolio.id;
                    return (
                      <tr
                        key={f.id}
                        tabIndex={0}
                        aria-selected={isSelected}
                        onClick={() => {
                          setSelectedFolioId(f.id);
                          setFeedback('');
                        }}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedFolioId(f.id);
                            setFeedback('');
                          }
                        }}
                        className={`${
                          isSelected ? 'bg-light-surface-container-low' : 'hover:bg-light-surface-container-low'
                        } cursor-pointer transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-light-primary focus-visible:-outline-offset-2`}
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex items-center gap-1.5">
                            <p className="font-mono text-mono-md text-light-on-surface tabular-nums">
                              Suite {f.id}
                            </p>
                            {!oyoViewOnly && f.side === 'garage' && (
                              <span className="px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant font-mono text-[10px] uppercase">
                                Garage
                              </span>
                            )}
                          </div>
                          <p className="font-body text-label-sm text-light-outline">{f.suiteType}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-label text-label-lg text-light-on-surface">{f.guest}</p>
                          <p className="font-body text-body-sm text-light-on-surface-variant">
                            {f.nights} night{f.nights > 1 ? 's' : ''}
                            {!oyoViewOnly && f.adjustments && f.adjustments.length > 0 && (
                              <span className="text-light-tertiary"> · Transfer line posted</span>
                            )}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-body text-body-sm text-light-on-surface">{f.method}</p>
                          <p className="font-mono text-mono-sm text-light-outline">
                            {f.hold ? '$50 hold active' : 'Hold released'}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <span
                            className={`font-mono text-mono-md tabular-nums ${
                              balance > 0 ? 'text-light-primary' : 'text-light-secondary'
                            }`}
                          >
                            ${balance.toFixed(2)}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {balance > 0 ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm">
                              Due
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                              Settled
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right: Live Payment Terminal & Folio Inspector */}
          <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-5">
            <header className="flex items-start justify-between gap-2 pb-3 border-b border-light-outline-variant">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Suite {selectedFolio.id} · Folio
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                  {selectedFolio.guest} · {selectedFolio.nights} night{selectedFolio.nights > 1 ? 's' : ''} (
                  {selectedFolio.suiteType})
                </p>
              </div>
              <span
                className={`inline-flex items-center px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                  inspectorCalc.balance > 0
                    ? 'bg-light-error-container text-light-on-error-container'
                    : 'bg-light-secondary-container text-light-on-secondary-container'
                }`}
              >
                {inspectorCalc.balance > 0 ? 'Due' : 'Settled'}
              </span>
            </header>

            {/* Itemized Breakdown */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Room ({selectedFolio.nights} night{selectedFolio.nights > 1 ? 's' : ''} × $
                  {selectedFolio.rate.toFixed(2)})
                </span>
                <span className="font-mono text-mono-sm tabular-nums text-light-on-surface">
                  ${inspectorCalc.room.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-light-on-surface-variant">Occupancy tax (17%)</span>
                <span className="font-mono text-mono-sm tabular-nums text-light-on-surface">
                  ${inspectorCalc.tax.toFixed(2)}
                </span>
              </div>
              {(selectedFolio.adjustments ?? []).map(item => {
                const displayLabel =
                  oyoViewOnly && item.internalOnly ? item.oyoLabel : item.label;
                return (
                  <div key={item.id} className="flex items-start justify-between gap-2">
                    <span className="font-body text-body-sm text-light-on-surface-variant flex items-center gap-1.5 flex-wrap">
                      <span>{displayLabel}</span>
                      {!oyoViewOnly && item.internalOnly && (
                        <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-light-tertiary-container text-light-on-tertiary-container font-mono text-[10px] uppercase">
                          <AppIcon name="visibility_off" size={10} />
                          Internal
                        </span>
                      )}
                    </span>
                    <span
                      className={`font-mono text-mono-sm tabular-nums shrink-0 ${
                        item.amount < 0 ? 'text-light-secondary' : 'text-light-primary'
                      }`}
                    >
                      {item.amount < 0 ? '-' : '+'}${Math.abs(item.amount).toFixed(2)}
                    </span>
                  </div>
                );
              })}
              <div className="flex items-center justify-between">
                <span className="font-body text-body-sm text-light-on-surface-variant">Payments applied</span>
                <span className="font-mono text-mono-sm tabular-nums text-light-secondary">
                  -${selectedFolio.paid.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-2.5 border-t border-light-outline-variant">
                <span className="font-headline text-title-sm text-light-on-surface">Balance due</span>
                <span className="font-headline text-headline-md text-light-primary tabular-nums">
                  ${inspectorCalc.balance.toFixed(2)}
                </span>
              </div>
            </div>

            {!oyoViewOnly && selectedFolio.internalTransferNote && (
              <div className="rounded-md border border-light-tertiary/30 bg-light-tertiary-container/45 px-3 py-2.5 flex items-start gap-2">
                <AppIcon name="visibility_off" size={15} className="text-light-tertiary shrink-0 mt-0.5" />
                <p className="font-body text-[12px] text-light-on-tertiary-container">
                  {selectedFolio.internalTransferNote}
                </p>
              </div>
            )}

            {/* Payment Terminal Controls */}
            <form onSubmit={handlePaymentSubmit} className="pt-3 border-t border-light-outline-variant flex flex-col gap-3.5">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="pay-amount" className="font-label text-label-lg text-light-on-surface">
                  Amount to collect ($)
                </label>
                <input
                  id="pay-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={payAmount}
                  onChange={e => setPayAmount(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="pay-tender" className="font-label text-label-lg text-light-on-surface">
                  Tender method
                </label>
                <select
                  id="pay-tender"
                  value={tender}
                  onChange={e => setTender(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  <option value="Card Terminal (Chip / Tap)">Card Terminal (Chip / Tap)</option>
                  <option value="Cash Drawer">Cash Drawer</option>
                  <option value="OTA Virtual Card">OTA Virtual Card</option>
                </select>
              </div>

              <button
                type="submit"
                disabled={inspectorCalc.balance <= 0 || Number(payAmount || 0) <= 0}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 transition-colors duration-state-change cursor-pointer shadow-sm"
              >
                <AppIcon name="credit_score" size={17} />
                <span className="font-label text-label-lg">
                  {inspectorCalc.balance > 0
                    ? `Process $${Number(payAmount || 0).toFixed(2)} Payment`
                    : 'Folio Settled'}
                </span>
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={!selectedFolio.hold}
                  onClick={() => {
                    releaseFolioHold(selectedFolio.id);
                    setFeedback(`$50.00 deposit hold released for Suite ${selectedFolio.id}.`);
                  }}
                  className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low disabled:opacity-50 font-label text-label-sm cursor-pointer"
                >
                  {selectedFolio.hold ? 'Release $50 Hold' : 'Hold Released'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFeedback(`Receipt opened for Suite ${selectedFolio.id} (${selectedFolio.guest}).`);
                    window.print();
                  }}
                  className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-sm cursor-pointer"
                >
                  Print Receipt
                </button>
              </div>

              {selectedSuite?.status === 'occupied' && (
                <button
                  type="button"
                  onClick={() => setMoveModalOpen(true)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-low text-light-on-surface hover:border-light-primary hover:text-light-primary font-label text-label-sm cursor-pointer"
                >
                  <AppIcon name="swap_horiz" size={16} />
                  Move / Transfer Guest &amp; Balance
                </button>
              )}

              {feedback && (
                <p role="status" aria-live="polite" className="font-body text-body-sm text-light-secondary text-center">
                  {feedback}
                </p>
              )}
            </form>
          </aside>
        </section>
      </main>

      {/* Shift Closeout Modal */}
      <Modal
        open={closeoutModalOpen}
        onClose={() => setCloseoutModalOpen(false)}
        labelledBy="closeout-modal-title"
      >
        <header className="flex items-center justify-between pb-3 border-b border-light-outline-variant mb-4">
          <h2 id="closeout-modal-title" className="font-headline text-headline-md text-light-on-surface">
            PM Shift Drawer Closeout
          </h2>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setCloseoutModalOpen(false)}
            className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer"
          >
            <AppIcon name="close" size={17} />
          </button>
        </header>

        <div className="flex flex-col gap-2.5 text-body-sm">
          <div className="flex justify-between">
            <span className="text-light-on-surface-variant">Card terminal batch</span>
            <span className="font-mono text-light-on-surface tabular-nums">${shiftCardCollected.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-light-on-surface-variant">Cash drawer count</span>
            <span className="font-mono text-light-on-surface tabular-nums">${shiftCashCollected.toFixed(2)}</span>
          </div>
          <div className="flex justify-between pt-2 border-t border-light-outline-variant font-semibold">
            <span className="text-light-on-surface">Total shift collected</span>
            <span className="font-mono text-light-primary tabular-nums">${shiftCollected.toFixed(2)}</span>
          </div>
        </div>

        <footer className="flex justify-end gap-2 mt-5 pt-3 border-t border-light-outline-variant">
          <button
            type="button"
            onClick={() => setCloseoutModalOpen(false)}
            className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface font-label text-label-lg cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              closeDrawer();
              setCloseoutModalOpen(false);
            }}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
          >
            Confirm Closeout
          </button>
        </footer>
      </Modal>

      <MoveGuestModal
        open={moveModalOpen}
        onClose={() => setMoveModalOpen(false)}
        initialFromSuiteId={selectedFolio?.id}
        onMoved={(msg, toSuiteId) => {
          setFeedback(msg);
          if (!oyoViewOnly) {
            setSelectedFolioId(toSuiteId);
          }
        }}
      />
    </div>
  );
};
