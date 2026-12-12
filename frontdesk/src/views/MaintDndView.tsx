import React, { useState } from 'react';
import { AppIcon, IconBadge } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { Modal } from '../components/Modal';
import { useProperty } from '../context/PropertyContext';

export const MaintDndView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const { suites, tickets, clearTicket, addWorkOrder } = useProperty();

  const [activeFilter, setActiveFilter] = useState<'active' | 'maint' | 'dnd' | 'resolved'>('active');
  const [selectedSuiteId, setSelectedSuiteId] = useState<number>(7);
  const [feedback, setFeedback] = useState<string>('');

  // Log Work Order modal
  const [modalOpen, setModalOpen] = useState(false);
  const [woSuiteId, setWoSuiteId] = useState<number>(suites[0]?.id ?? 7);
  const [woKind, setWoKind] = useState<'maint' | 'dnd'>('maint');
  const [woPriority, setWoPriority] = useState<'Urgent' | 'Privacy' | 'Standard'>('Urgent');
  const [woIssue, setWoIssue] = useState('');
  const [woOwner, setWoOwner] = useState('Carlos R. (Tech)');
  const [woNote, setWoNote] = useState('');

  const activeCount = tickets.filter(t => !t.resolved).length;
  const maintCount = tickets.filter(t => !t.resolved && t.kind === 'maint').length;
  const dndCount = tickets.filter(t => !t.resolved && t.kind === 'dnd').length;
  const urgentCount = tickets.filter(t => !t.resolved && t.priority === 'Urgent').length;
  const resolvedCount = 3 + tickets.filter(t => t.resolved).length;

  const filtered = tickets.filter(t => {
    if (activeFilter === 'active') return !t.resolved;
    if (activeFilter === 'maint') return !t.resolved && t.kind === 'maint';
    if (activeFilter === 'dnd') return !t.resolved && t.kind === 'dnd';
    if (activeFilter === 'resolved') return t.resolved;
    return true;
  });

  const current = tickets.find(x => x.id === selectedSuiteId) || filtered[0] || tickets[0];

  const handleExportCsv = () => {
    const header = 'Suite,Type,Wing,Kind,Priority,Issue,Owner,Reported,Resolved\n';
    const rows = tickets
      .map(
        t =>
          `${t.id},"${t.suiteType}","${t.wing}","${t.kind}","${t.priority}","${t.issue.replace(/"/g, '""')}","${
            t.owner
          }","${t.reported}",${t.resolved}`
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sagekey-90631-maint-dnd-log.csv';
    a.click();
    URL.revokeObjectURL(url);
    setFeedback('Maintenance & DND log exported (CSV).');
  };

  const handleCreateWorkOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!woIssue.trim()) return;
    addWorkOrder(woSuiteId, woKind, woPriority, woIssue.trim(), woOwner, woNote.trim() || woIssue.trim());
    setSelectedSuiteId(woSuiteId);
    setModalOpen(false);
    setWoIssue('');
    setWoNote('');
    setFeedback(`Work order logged for Suite ${woSuiteId}.`);
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-headline text-headline-lg text-light-on-surface">Maint / DND</h1>
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-status-maint-bg text-status-maint font-label text-label-sm whitespace-nowrap"
              >
                {activeCount} suites on hold
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Engineering tickets &amp; Do Not Disturb compliance · OYO #90631
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="download" size={17} />
            <span className="font-label text-label-lg">Export Log</span>
          </button>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer shadow-sm whitespace-nowrap shrink-0"
          >
            <AppIcon name="add" size={17} />
            <span className="font-label text-label-lg">Log Work Order</span>
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="main-content" tabIndex={-1} className="p-6 flex flex-col gap-6 focus:outline-none">
        {/* KPI Strip */}
        <section aria-label="Maintenance and DND summary" className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Active holds</p>
              <IconBadge name="block" tone="violet" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-status-maint tabular-nums">
              {activeCount} suite{activeCount === 1 ? '' : 's'}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {maintCount} Maintenance · {dndCount} Do Not Disturb
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Urgent work orders</p>
              <IconBadge name="warning" tone="crimson" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-error tabular-nums">{urgentCount} urgent</p>
            <p className="font-body text-body-sm text-light-on-surface-variant truncate">
              {urgentCount > 0
                ? tickets
                    .filter(t => !t.resolved && t.priority === 'Urgent')
                    .slice(0, 2)
                    .map(t => `Suite ${t.id} ${t.issue}`)
                    .join(' · ')
                : 'No urgent engineering holds'}
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-2">
            <div className="flex items-center justify-between gap-2">
              <p className="font-label text-label-sm uppercase text-light-outline">Resolved this week</p>
              <IconBadge name="check_circle" tone="emerald" size="sm" />
            </div>
            <p className="font-headline text-headline-lg text-light-secondary tabular-nums">
              {resolvedCount} cleared
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant">Avg resolution time 38 min</p>
          </article>
        </section>

        {/* Holds Table + Inspector Split */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Active Holds & Work Orders */}
          <div className="lg:col-span-8 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden flex flex-col">
            <div className="p-4 border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Hold type filter">
                {(
                  [
                    { key: 'active', label: `Active Holds (${activeCount})` },
                    { key: 'maint', label: `Maintenance (${maintCount})` },
                    { key: 'dnd', label: `DND (${dndCount})` },
                    { key: 'resolved', label: 'Resolved' },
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
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Suite</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Issue / Hold</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Owner</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline">Type</th>
                    <th className="px-3 py-3 font-label text-label-sm uppercase text-light-outline text-right">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-light-outline-variant">
                  {filtered.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center font-body text-body-sm text-light-outline">
                        No tickets in this category.
                      </td>
                    </tr>
                  ) : (
                    filtered.map(t => {
                      const isSel = current && t.id === current.id;
                      return (
                        <tr
                          key={`${t.id}-${t.reported}`}
                          tabIndex={0}
                          aria-selected={Boolean(isSel)}
                          onClick={() => {
                            setSelectedSuiteId(t.id);
                            setFeedback('');
                          }}
                          onKeyDown={e => {
                            if (e.target !== e.currentTarget) return;
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedSuiteId(t.id);
                              setFeedback('');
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
                            <p className="font-body text-label-sm text-light-outline whitespace-nowrap">
                              {t.suiteType}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-body text-body-sm text-light-on-surface">{t.issue}</p>
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-body text-body-sm text-light-on-surface-variant whitespace-nowrap">
                              {t.owner}
                            </p>
                          </td>
                          <td className="px-3 py-3">
                            {t.resolved ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap">
                                Cleared
                              </span>
                            ) : t.kind === 'maint' ? (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm whitespace-nowrap">
                                Maint
                              </span>
                            ) : (
                              <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-status-maint-bg text-status-maint font-label text-label-sm whitespace-nowrap">
                                DND
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-right" onClick={e => e.stopPropagation()}>
                            {t.resolved ? (
                              <span className="font-mono text-mono-sm text-light-secondary whitespace-nowrap">DONE</span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => clearTicket(t.id)}
                                className="px-2.5 py-1 rounded bg-status-maint-bg text-status-maint font-label text-label-sm whitespace-nowrap cursor-pointer"
                              >
                                Clear Hold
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

          {/* Right: Work Order & Hold Inspector */}
          {current && (
            <aside className="lg:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-5">
              <header className="flex items-start justify-between gap-2 pb-3 border-b border-light-outline-variant">
                <div>
                  <h2 className="font-headline text-headline-md text-light-on-surface">
                    Suite {current.id} · {current.kind === 'maint' ? 'Maint' : 'DND'}
                  </h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                    {current.suiteType} · Rooms {current.wing}
                  </p>
                </div>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm whitespace-nowrap">
                  {current.resolved ? 'Cleared' : current.priority}
                </span>
              </header>

              <div className="flex flex-col gap-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Assigned to</span>
                  <span className="font-label text-label-lg text-light-on-surface">{current.owner}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="font-body text-body-sm text-light-on-surface-variant">Reported</span>
                  <span className="font-mono text-mono-sm text-light-on-surface tabular-nums">
                    {current.reported}
                  </span>
                </div>
              </div>

              <div className="p-3 rounded bg-light-surface-container-low">
                <p className="font-label text-label-sm uppercase text-light-outline">Field notes</p>
                <p className="font-body text-body-sm text-light-on-surface mt-1">{current.note}</p>
              </div>

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  disabled={current.resolved}
                  onClick={() => {
                    clearTicket(current.id);
                    setFeedback(`Hold cleared for Suite ${current.id} and sent to Housekeeping.`);
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 transition-colors duration-state-change cursor-pointer shadow-sm"
                >
                  <AppIcon name="task_alt" size={17} />
                  <span className="font-label text-label-lg">Clear Hold &amp; Send to Dirty</span>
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

      {/* Log Work Order Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        labelledBy="wo-modal-title"
      >
        <header className="flex items-center justify-between pb-3 border-b border-light-outline-variant mb-4">
          <h2 id="wo-modal-title" className="font-headline text-headline-md text-light-on-surface">
            Log Work Order / DND
          </h2>
          <button
            type="button"
            aria-label="Close dialog"
            onClick={() => setModalOpen(false)}
            className="w-9 h-9 rounded border border-light-outline-variant flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container-low cursor-pointer"
          >
            <AppIcon name="close" size={17} />
          </button>
        </header>

            <form onSubmit={handleCreateWorkOrder} className="flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="wo-suite" className="font-label text-label-lg text-light-on-surface">
                    Suite
                  </label>
                  <select
                    id="wo-suite"
                    value={woSuiteId}
                    onChange={e => setWoSuiteId(Number(e.target.value))}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
                  >
                    {suites.map(s => (
                      <option key={s.id} value={s.id}>
                        Suite {s.id} ({s.type})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="wo-kind" className="font-label text-label-lg text-light-on-surface">
                    Hold type
                  </label>
                  <select
                    id="wo-kind"
                    value={woKind}
                    onChange={e => setWoKind(e.target.value as 'maint' | 'dnd')}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
                  >
                    <option value="maint">Maintenance</option>
                    <option value="dnd">Do Not Disturb</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="wo-priority" className="font-label text-label-lg text-light-on-surface">
                    Priority
                  </label>
                  <select
                    id="wo-priority"
                    value={woPriority}
                    onChange={e => setWoPriority(e.target.value as 'Urgent' | 'Privacy' | 'Standard')}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
                  >
                    <option value="Urgent">Urgent</option>
                    <option value="Standard">Standard</option>
                    <option value="Privacy">Privacy</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="wo-owner" className="font-label text-label-lg text-light-on-surface">
                    Assigned to
                  </label>
                  <select
                    id="wo-owner"
                    value={woOwner}
                    onChange={e => setWoOwner(e.target.value)}
                    className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
                  >
                    <option value="Carlos R. (Tech)">Carlos R. (Tech)</option>
                    <option value="Front Desk">Front Desk</option>
                    <option value="Housekeeping Lead">Housekeeping Lead</option>
                  </select>
                </div>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="wo-issue" className="font-label text-label-lg text-light-on-surface">
                  Issue / hold summary
                </label>
                <input
                  id="wo-issue"
                  type="text"
                  required
                  value={woIssue}
                  onChange={e => setWoIssue(e.target.value)}
                  placeholder="e.g. Bathroom sink faucet drip"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="wo-note" className="font-label text-label-lg text-light-on-surface">
                  Field notes
                </label>
                <textarea
                  id="wo-note"
                  rows={2}
                  value={woNote}
                  onChange={e => setWoNote(e.target.value)}
                  placeholder="Additional context for tech or front desk..."
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
                />
              </div>

              <footer className="flex justify-end gap-2 pt-3 border-t border-light-outline-variant">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface font-label text-label-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer"
                >
                  Save Work Order
                </button>
              </footer>
            </form>
      </Modal>
    </div>
  );
};
