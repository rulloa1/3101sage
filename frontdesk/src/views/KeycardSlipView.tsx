import React, { useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { QrCodeSvg } from '../components/QrCodeSvg';
import { useProperty } from '../context/PropertyContext';
import { PROPERTY_MEDIA } from '../data/propertyMedia';
import { buildSuiteQrUrl } from '../lib/qrLinks';

export const KeycardSlipView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const { suites, keycardDraft, setKeycardDraft, navigate } = useProperty();
  const [feedback, setFeedback] = useState('');
  const [queued, setQueued] = useState(false);

  const selectedSuite = suites.find(s => s.id === keycardDraft.suiteId) || suites[0];

  const handleEncode = () => {
    setFeedback(`2 keycards encoded for Suite ${keycardDraft.suiteId} (${keycardDraft.doorPin}).`);
  };

  const handleQueuePrint = () => {
    setQueued(true);
    setFeedback(`Keycard slip ready for Suite ${keycardDraft.suiteId}.`);
    window.print();
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-headline text-headline-lg text-light-on-surface">Keycard slip</h1>
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap"
              >
                Thermal printer ready
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Generate guest keycard sleeve with door PIN, Wi-Fi &amp; 2-way room QR
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={handleEncode}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="nfc" size={17} className="text-light-primary" duotone />
            <span className="font-label text-label-lg">Encode Keycards</span>
          </button>
          <button
            type="button"
            onClick={handleQueuePrint}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change cursor-pointer shadow-sm whitespace-nowrap shrink-0"
          >
            <AppIcon name="print" size={17} />
            <span className="font-label text-label-lg">{queued ? 'Slip Queued' : 'Queue Slip Print'}</span>
          </button>
        </div>
      </header>

      {/* Main Two-Column Content */}
      <main id="main-content" tabIndex={-1} className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start focus:outline-none">
        {/* Left: Slip Configuration */}
        <section className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4 print:hidden">
          <header className="pb-3 border-b border-light-outline-variant">
            <h2 className="font-headline text-headline-md text-light-on-surface">Slip details</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Customize suite details before printing sleeve.
            </p>
          </header>

          <div className="flex flex-col gap-3.5">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="slip-suite" className="font-label text-label-lg text-light-on-surface">
                Suite
              </label>
              <select
                id="slip-suite"
                value={keycardDraft.suiteId}
                onChange={e => {
                  setQueued(false);
                  setFeedback('');
                  setKeycardDraft(d => ({ ...d, suiteId: Number(e.target.value) }));
                }}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              >
                {suites.map(s => (
                  <option key={s.id} value={s.id}>
                    Suite {s.id} · {s.type}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="slip-guest" className="font-label text-label-lg text-light-on-surface">
                Guest name
              </label>
              <input
                id="slip-guest"
                type="text"
                value={keycardDraft.guestName}
                onChange={e => setKeycardDraft(d => ({ ...d, guestName: e.target.value }))}
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="slip-pin" className="font-label text-label-lg text-light-on-surface">
                  Door PIN
                </label>
                <input
                  id="slip-pin"
                  type="text"
                  value={keycardDraft.doorPin}
                  onChange={e => setKeycardDraft(d => ({ ...d, doorPin: e.target.value }))}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="slip-checkout" className="font-label text-label-lg text-light-on-surface">
                  Check-out
                </label>
                <input
                  id="slip-checkout"
                  type="text"
                  value={keycardDraft.checkout}
                  onChange={e => setKeycardDraft(d => ({ ...d, checkout: e.target.value }))}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2">
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={keycardDraft.includeQr}
                  onChange={e => setKeycardDraft(d => ({ ...d, includeQr: e.target.checked }))}
                  className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface">Include 2-way Room QR code</span>
              </label>
              <label className="flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={keycardDraft.includeContacts}
                  onChange={e => setKeycardDraft(d => ({ ...d, includeContacts: e.target.checked }))}
                  className="rounded border-light-outline text-light-primary focus:ring-light-primary"
                />
                <span className="font-body text-body-sm text-light-on-surface">
                  Include Desk &amp; Security phone numbers
                </span>
              </label>
            </div>
          </div>

          {feedback && (
            <p role="status" aria-live="polite" className="font-body text-body-sm text-light-secondary">
              {feedback}
            </p>
          )}
        </section>

        {/* Right: Printable Keycard Sleeve Preview */}
        <section
          aria-label="Keycard sleeve preview"
          className="lg:col-span-7 relative overflow-hidden flex flex-col items-center justify-center p-6 rounded-md bg-[#18181B] border border-light-outline-variant gap-4 shadow-sm"
        >
          <img
            src={PROPERTY_MEDIA.lobbyConcierge}
            alt="OYO Houston Galleria limestone concierge desk"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-45"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-[#121316]/60 via-[#121316]/50 to-[#121316]/75 backdrop-blur-[1px]" />
          <div className="print-paper relative z-10 w-full max-w-md bg-light-surface-bright border border-white/20 rounded-md p-6 shadow-xl">
            {/* Inner Editorial Frame matching OYO #90631 Door Sheet */}
            <div className="border border-light-outline-variant rounded p-5 flex flex-col gap-5">
              {/* OYO Header */}
              <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-light-primary text-light-on-primary font-display font-extrabold text-label-sm tracking-tight">
                    OYO
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant">#90631 · 3101 SAGE RD</span>
                </div>
                <span className="font-mono text-mono-sm text-light-outline">HOUSTON, TX</span>
              </div>

              {/* Suite & Guest Hero */}
              <div className="flex items-baseline justify-between gap-4">
                <div>
                  <p className="font-label text-label-sm uppercase text-light-outline">Welcome</p>
                  <h3 className="font-headline text-display-lg text-light-on-surface tabular-nums">
                    Suite {keycardDraft.suiteId}
                  </h3>
                  <p className="font-body text-body-md text-light-on-surface-variant">
                    {keycardDraft.guestName || 'Guest'} · {selectedSuite?.type || '1BR Queen Suite'}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-label text-label-sm uppercase text-light-outline">Check-out</p>
                  <p className="font-mono text-mono-sm text-light-on-surface tabular-nums mt-0.5">
                    {keycardDraft.checkout || 'Dec 7 · 11:00 AM'}
                  </p>
                </div>
              </div>

              {/* Door PIN & Wi-Fi Grid */}
              <div className="grid grid-cols-2 gap-3">
                <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
                  <p className="font-label text-label-sm uppercase text-light-outline">Door PIN</p>
                  <p className="font-headline text-headline-md text-light-primary tabular-nums mt-0.5">
                    {keycardDraft.doorPin || '—'}
                  </p>
                </div>
                <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant">
                  <p className="font-label text-label-sm uppercase text-light-outline">Wi-Fi · OYO_90631_Guest</p>
                  <p className="font-mono text-mono-md text-light-on-surface mt-0.5">OYO3101</p>
                </div>
              </div>

              {/* Room QR for 2-Way Desk Chat */}
              {keycardDraft.includeQr && (
                <div className="p-3.5 rounded bg-light-surface-container-low border border-light-outline-variant flex items-center gap-3.5">
                  <div className="w-24 h-24 shrink-0 bg-white p-1 rounded border border-light-outline-variant">
                    <QrCodeSvg
                      value={buildSuiteQrUrl(keycardDraft.suiteId)}
                      label={`Suite ${keycardDraft.suiteId} Room QR Code`}
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="font-label text-label-lg text-light-on-surface">Message Front Desk 24/7</p>
                    <p className="font-mono text-mono-sm text-light-primary truncate">
                      {buildSuiteQrUrl(keycardDraft.suiteId)}
                    </p>
                    <p className="font-body text-label-sm text-light-on-surface-variant">
                      Scan for towels, late checkout, or support.
                    </p>
                  </div>
                </div>
              )}

              {/* Direct Desk & Security Contacts */}
              {keycardDraft.includeContacts && (
                <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between text-body-sm text-light-on-surface-variant">
                  <span>
                    Desk: <span className="font-mono text-light-on-surface">832.834.0203</span>
                  </span>
                  <span>
                    Security: <span className="font-mono text-light-on-surface">713.446.0395</span>
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('guest-portal')}
            className="relative z-10 px-3.5 py-1.5 rounded bg-white/95 text-light-primary hover:bg-white text-body-sm font-label shadow-sm cursor-pointer print:hidden"
          >
            Test scanned guest mobile experience →
          </button>
        </section>
      </main>
    </div>
  );
};
