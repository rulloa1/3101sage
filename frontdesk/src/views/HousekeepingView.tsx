import React, { useState } from 'react';
import { AppIcon, IconBadge } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { Modal } from '../components/Modal';
import { useProperty } from '../context/PropertyContext';

const STAFF = ['Unassigned', 'Maria G.', 'Rosa L.', 'Elena R.'];

export const HousekeepingView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const { suites, hkTasks, assignHkStaff, autoAssignDirty, updateHkStatus } = useProperty();

  const [activeFilter, setActiveFilter] = useState<'all' | 'dirty' | 'cleaning' | 'priority'>('all');
  const [selectedSuiteId, setSelectedSuiteId] = useState<number>(12);
  const [qcFeedback, setQcFeedback] = useState<string>('');
  const [sheetPreviewOpen, setSheetPreviewOpen] = useState(false);

  const [qcChecks, setQcChecks] = useState({
    linens: true,
    bathroom: true,
    hvac: true,
    lostFound: true,
  });

  const dirtyCount = hkTasks.filter(t => t.status === 'dirty').length;
  const cleaningCount = hkTasks.filter(t => t.status === 'cleaning').length;
  const readyCount = suites.filter(s => s.status === 'clean').length;

  const filtered = hkTasks.filter(t => {
    if (activeFilter === 'dirty') return t.status === 'dirty';
    if (activeFilter === 'cleaning') return t.status === 'cleaning';
    if (activeFilter === 'priority') return t.priority === 'high' && t.status !== 'clean';
    return true;
  });

  const selectedTask = hkTasks.find(t => t.id === selectedSuiteId) || hkTasks[0];

  const handlePassQc = () => {
    if (!selectedTask) return;
    updateHkStatus(selectedTask.id, 'clean');
    setQcFeedback(`Suite ${selectedTask.id} passed QC and is now ready to sell.`);
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-headline text-headline-lg text-light-on-surface">Housekeeping</h1>
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container"
              >
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-light-secondary" />
                <span className="font-label text-label-sm whitespace-nowrap">3 attendants active</span>
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Turnover &amp; QC · OYO #90631 · 3101 Sage Rd
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSheetPreviewOpen(true)}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="print" size={17} />
            <span className="font-label text-label-lg">Print Sheet</span>
          </button>
          <button
            type="button"
            onClick={() => {
              autoAssignDirty();
              setQcFeedback('Unassigned suites distributed across Maria G., Rosa L., and Elena R.');
            }}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer shadow-sm whitespace-nowrap shrink-0"
          >
            <AppIcon name="auto_awesome" size={17} />
            <span className="font-label text-label-lg">Auto-Assign Dirty</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="p-6 flex flex-col gap-6 focus:outline-none">
        {/* Turnover KPI Strip */}
        <section aria-label="Housekeeping overview" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Dirty queue</p>
              <IconBadge name="mop" tone="crimson" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-error tabular-nums">
              {dirtyCount} suite{dirtyCount === 1 ? '' : 's'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {hkTasks.filter(t => t.priority === 'high' && t.status !== 'clean').length} priority · Suite 10 due 3:00 PM
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">In progress</p>
              <IconBadge name="hourglass_top" tone="amber" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-status-cleaning tabular-nums">
              {cleaningCount} suite{cleaningCount === 1 ? '' : 's'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {cleaningCount > 0
                ? `Suites ${hkTasks
                    .filter(t => t.status === 'cleaning')
                    .map(t => t.id)
                    .join(', ')} · In turnover`
                : 'No suites currently in cleaning'}
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Turned today</p>
              <IconBadge name="task_alt" tone="emerald" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-secondary tabular-nums">{readyCount} ready</p>
            <p className="font-body text-body-sm text-light-on-surface-variant">Passed QC &amp; ready for walk-ins</p>
          </article>
        </section>

        {/* Turnover Queue + Attendant & QC Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Prioritized Turnover Queue */}
          <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Housekeeping filter">
                {(
                  [
                    { key: 'all', label: `All Attention (${hkTasks.length})` },
                    { key: 'dirty', label: `Dirty (${dirtyCount})` },
                    { key: 'cleaning', label: `In Progress (${cleaningCount})` },
                    { key: 'priority', label: 'High Priority' },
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
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">FLOOR 1</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Suite</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Priority &amp; Note</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Attendant</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline">Status</th>
                    <th className="px-4 py-3 font-label text-label-sm uppercase text-light-outline text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center font-body text-body-sm text-light-outline">
                        No suites match this housekeeping filter.
                      </td>
                    </tr>
                  ) : (
                  filtered.map(t => {
                    const isSel = t.id === selectedSuiteId;
                    return (
                      <tr
                        key={t.id}
                        tabIndex={0}
                        aria-selected={isSel}
                        onClick={() => {
                          setSelectedSuiteId(t.id);
                          setQcFeedback('');
                        }}
                        onKeyDown={e => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setSelectedSuiteId(t.id);
                            setQcFeedback('');
                          }
                        }}
                        className={`${
                          isSel ? 'bg-light-surface-container-low' : 'hover:bg-light-surface-container-low'
                        } cursor-pointer transition-colors duration-state-change focus-visible:outline-2 focus-visible:outline-light-primary focus-visible:-outline-offset-2`}
                      >
                        <td className="px-3 py-3">
                          <p className="font-mono text-mono-md text-light-on-surface tabular-nums whitespace-nowrap">
                            Suite {t.id}
                          </p>
                          <p className="font-body text-label-sm text-light-outline whitespace-nowrap">{t.type}</p>
                        </td>
                        <td className="px-3 py-3">
                          <p
                            className={`font-body text-body-sm ${
                              t.priority === 'high' ? 'text-light-primary font-medium' : 'text-light-on-surface-variant'
                            }`}
                          >
                            {t.note}
                          </p>
                        </td>
                        <td className="px-3 py-3" onClick={e => e.stopPropagation()}>
                          <select
                            aria-label={`Assign staff to Suite ${t.id}`}
                            value={t.staff}
                            onChange={e => assignHkStaff(t.id, e.target.value)}
                            className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2 py-1 text-body-sm text-light-on-surface"
                          >
                            {STAFF.map(st => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-3">
                          {t.status === 'clean' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap">
                              Clean
                            </span>
                          ) : t.status === 'cleaning' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-status-cleaning-bg text-status-cleaning font-label text-label-sm whitespace-nowrap">
                              Cleaning
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm whitespace-nowrap">
                              Dirty
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right" onClick={e => e.stopPropagation()}>
                          {t.status === 'dirty' ? (
                            <button
                              type="button"
                              onClick={() => updateHkStatus(t.id, 'cleaning')}
                              className="px-2.5 py-1 rounded bg-light-error-container text-light-on-error-container font-label text-label-sm whitespace-nowrap cursor-pointer"
                            >
                              Start Clean
                            </button>
                          ) : t.status === 'cleaning' ? (
                            <button
                              type="button"
                              onClick={() => updateHkStatus(t.id, 'clean')}
                              className="px-2.5 py-1 rounded bg-status-cleaning-bg text-status-cleaning font-label text-label-sm whitespace-nowrap cursor-pointer"
                            >
                              QC &amp; Clean
                            </button>
                          ) : (
                            <span className="font-mono text-mono-sm text-light-secondary whitespace-nowrap">READY</span>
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

          {/* Right: Attendant Workload & Room QC Checklist */}
          <aside className="lg:col-span-4 flex flex-col gap-5">
            <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
              <header className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
                <h2 className="font-headline text-headline-md text-light-on-surface">Attendant workload</h2>
                <span className="font-mono text-mono-sm text-light-on-surface-variant">PM SHIFT</span>
              </header>
              <div className="flex flex-col gap-3">
                {['Maria G.', 'Rosa L.', 'Elena R.'].map(name => {
                  const assigned = hkTasks.filter(t => t.staff === name && t.status !== 'clean').length;
                  const done = hkTasks.filter(t => t.staff === name && t.status === 'clean').length;
                  return (
                    <div
                      key={name}
                      className="p-3 rounded bg-light-surface-container-low flex items-center justify-between gap-3"
                    >
                      <div>
                        <p className="font-label text-label-lg text-light-on-surface">{name}</p>
                        <p className="font-body text-body-sm text-light-on-surface-variant">
                          {assigned} active · {done} turned
                        </p>
                      </div>
                      <span className="font-mono text-mono-sm text-light-secondary tabular-nums">{assigned} left</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Room QC Inspection Checklist */}
            {selectedTask && (
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
                <header className="flex items-center justify-between pb-3 border-b border-light-outline-variant">
                  <div>
                    <h2 className="font-headline text-headline-md text-light-on-surface">
                      Suite {selectedTask.id} · QC check
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                      {selectedTask.type} · Assigned to {selectedTask.staff}
                    </p>
                  </div>
                </header>

                <div className="flex flex-col gap-2.5">
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={qcChecks.linens}
                      onChange={e => setQcChecks(c => ({ ...c, linens: e.target.checked }))}
                      className="rounded border-light-outline text-light-secondary focus:ring-light-secondary"
                    />
                    <span className="font-body text-body-sm text-light-on-surface">
                      Fresh linens, pillows &amp; towel set
                    </span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={qcChecks.bathroom}
                      onChange={e => setQcChecks(c => ({ ...c, bathroom: e.target.checked }))}
                      className="rounded border-light-outline text-light-secondary focus:ring-light-secondary"
                    />
                    <span className="font-body text-body-sm text-light-on-surface">
                      Bathroom sanitized &amp; amenities restocked
                    </span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={qcChecks.hvac}
                      onChange={e => setQcChecks(c => ({ ...c, hvac: e.target.checked }))}
                      className="rounded border-light-outline text-light-secondary focus:ring-light-secondary"
                    />
                    <span className="font-body text-body-sm text-light-on-surface">
                      HVAC set to 72°F &amp; TV remote verified
                    </span>
                  </label>
                  <label className="flex items-center gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={qcChecks.lostFound}
                      onChange={e => setQcChecks(c => ({ ...c, lostFound: e.target.checked }))}
                      className="rounded border-light-outline text-light-secondary focus:ring-light-secondary"
                    />
                    <span className="font-body text-body-sm text-light-on-surface">
                      No lost-and-found items left behind
                    </span>
                  </label>
                </div>

                <button
                  type="button"
                  onClick={handlePassQc}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer shadow-sm"
                >
                  <AppIcon name="verified" size={17} />
                  <span className="font-label text-label-lg">Pass QC &amp; Mark Clean</span>
                </button>
                {qcFeedback && (
                  <p role="status" aria-live="polite" className="font-body text-body-sm text-light-secondary text-center">
                    {qcFeedback}
                  </p>
                )}
              </section>
            )}
          </aside>
        </section>
      </main>

      {/* Printable Assignment Sheet Modal */}
      <Modal
        open={sheetPreviewOpen}
        onClose={() => setSheetPreviewOpen(false)}
        labelledBy="hk-sheet-title"
        maxWidthClass="max-w-lg"
      >
        <header className="flex items-center justify-between pb-3 border-b border-light-outline-variant mb-4">
          <div>
            <h2 id="hk-sheet-title" className="font-headline text-headline-md text-light-on-surface">
              PM Shift Housekeeping Sheet
            </h2>
            <p className="font-mono text-mono-sm text-light-on-surface-variant">
              OYO #90631 · 3101 Sage Rd · Floor 1
            </p>
          </div>
          <button
            type="button"
            aria-label="Close sheet preview"
            onClick={() => setSheetPreviewOpen(false)}
            className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer"
          >
            <AppIcon name="close" size={17} />
          </button>
        </header>

        <div className="max-h-72 overflow-y-auto divide-y divide-light-outline-variant border border-light-outline-variant rounded">
          {hkTasks.map(t => (
            <div key={t.id} className="px-3 py-2 flex items-center justify-between text-body-sm">
              <span className="font-mono text-light-on-surface tabular-nums">
                Suite {t.id} ({t.type})
              </span>
              <span className="text-light-on-surface-variant">{t.staff}</span>
              <span className="font-mono text-mono-sm uppercase text-light-primary">{t.status}</span>
            </div>
          ))}
        </div>

        <footer className="flex justify-end gap-2 mt-5 pt-3 border-t border-light-outline-variant">
          <button
            type="button"
            onClick={() => setSheetPreviewOpen(false)}
            className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface font-label text-label-lg cursor-pointer"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              window.print();
              setSheetPreviewOpen(false);
            }}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
          >
            Print Sheet
          </button>
        </footer>
      </Modal>
    </div>
  );
};
