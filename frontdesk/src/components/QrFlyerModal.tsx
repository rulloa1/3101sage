import React, { useEffect, useState } from 'react';
import type { Suite } from '../types';
import { PROPERTY_MEDIA } from '../data/propertyMedia';
import { buildSuiteQrUrl } from '../lib/qrLinks';
import { AppIcon } from './AppIcon';
import { downloadQrPng, QrCodeSvg } from './QrCodeSvg';

interface QrFlyerModalProps {
  open: boolean;
  mode: 'single' | 'batch';
  suiteId: number | 'arrival';
  suites: Suite[];
  baseUrl: string;
  onClose: () => void;
}

const SingleFlyerCard: React.FC<{
  target: number | 'arrival';
  suiteType?: string;
  baseUrl: string;
  compact?: boolean;
}> = ({ target, suiteType, baseUrl, compact = false }) => {
  const isDoor = target === 'arrival' || target === 0;
  const url = buildSuiteQrUrl(target, baseUrl);

  return (
    <article
      className={`print-paper bg-white border-2 border-light-outline-variant rounded-lg overflow-hidden flex flex-col justify-between break-inside-avoid ${
        compact ? 'gap-3' : 'gap-4 max-w-md mx-auto w-full shadow-sm'
      }`}
    >
      {/* Top OYO Architectural Photo Banner */}
      <div className={`relative bg-[#18181B] overflow-hidden ${compact ? 'px-4 py-3' : 'px-5 py-4'}`}>
        <img
          src={isDoor ? PROPERTY_MEDIA.courtyardPoolDusk : PROPERTY_MEDIA.lobbyConcierge}
          alt="OYO Hotel & Apartments Houston Galleria"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-55"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#121316]/90 via-[#121316]/70 to-[#121316]/45" />
        <div className="relative z-10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-display font-extrabold text-[13px] tracking-tight">
              OYO
            </div>
            <div>
              <p className="font-headline text-title-sm text-white leading-tight">
                Houston Galleria · #90631
              </p>
              <p className="font-mono text-[11px] text-white/80">
                3101 Sage Rd · Houston, TX 77056
              </p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded bg-white/95 font-mono text-mono-sm text-light-primary font-bold shrink-0">
            {isDoor ? 'FRONT DOOR' : `SUITE ${target}`}
          </span>
        </div>
      </div>

      <div className={`flex flex-col justify-between flex-1 ${compact ? 'px-4 pb-4 gap-3' : 'px-6 pb-6 gap-5'}`}>

      {/* Center Scannable QR Hero */}
      <div className="flex flex-col items-center text-center gap-3">
        <div>
          <h3 className={`font-headline text-light-on-surface ${compact ? 'text-headline-md' : 'text-headline-lg'}`}>
            {isDoor ? 'After-Hours Check-In & Lobby Access' : `Suite ${target} · Digital Concierge`}
          </h3>
          <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
            {isDoor
              ? 'Scan with your phone camera to check in, verify ID, and message the 24/7 Front Desk.'
              : `${suiteType || 'Guest Suite'} · Scan to sign in, verify ID, get Wi-Fi, or chat live with Front Desk.`}
          </p>
        </div>

        <div
          className={`bg-white p-2 rounded-md border-2 border-light-on-surface shadow-xs ${
            compact ? 'w-40 h-40' : 'w-56 h-56'
          }`}
        >
          <QrCodeSvg value={url} label={isDoor ? 'Front Door Arrival QR' : `Suite ${target} QR Code`} />
        </div>

        <p className="font-mono text-[11px] text-light-primary break-all px-2">{url}</p>
      </div>

      {/* 3-Step Instructions */}
      <div className="grid grid-cols-3 gap-2 text-center bg-light-surface-container-low rounded-md p-2.5 border border-light-outline-variant">
        <div>
          <p className="font-mono text-[11px] font-bold text-light-primary">1. SCAN</p>
          <p className="font-body text-[11px] text-light-on-surface-variant">Open camera &amp; tap link</p>
        </div>
        <div>
          <p className="font-mono text-[11px] font-bold text-light-primary">2. SIGN IN</p>
          <p className="font-body text-[11px] text-light-on-surface-variant">Verify ID &amp; confirm stay</p>
        </div>
        <div>
          <p className="font-mono text-[11px] font-bold text-light-primary">3. CHAT</p>
          <p className="font-body text-[11px] text-light-on-surface-variant">Direct 24/7 Front Desk</p>
        </div>
      </div>

      {/* Wi-Fi & Direct Contacts Footer */}
      <div className="pt-2.5 border-t border-light-outline-variant flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <span className="font-mono text-light-on-surface">
          Wi-Fi: <strong>OYO_90631_Guest</strong> / <strong>OYO3101</strong>
        </span>
        <span className="font-mono text-light-on-surface-variant">
          Desk: <strong className="text-light-on-surface">832.834.0203</strong> · Sec:{' '}
          <strong className="text-light-on-surface">713.446.0395</strong>
        </span>
      </div>
      </div>
    </article>
  );
};

export const QrFlyerModal: React.FC<QrFlyerModalProps> = ({
  open,
  mode,
  suiteId,
  suites,
  baseUrl,
  onClose,
}) => {
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const selectedSuite = typeof suiteId === 'number' ? suites.find(s => s.id === suiteId) : undefined;
  const singleUrl = buildSuiteQrUrl(suiteId, baseUrl);

  const handleDownloadPng = async () => {
    setDownloading(true);
    try {
      const name = suiteId === 'arrival' ? 'oyo-90631-front-door-qr.png' : `oyo-90631-suite-${suiteId}-qr.png`;
      await downloadQrPng(singleUrl, name, 1024);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 print:static print:bg-white print:p-0"
      onMouseDown={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="qr-flyer-modal-title"
        className="w-full max-w-5xl max-h-[92vh] bg-light-surface rounded-lg border border-light-outline-variant shadow-2xl flex flex-col overflow-hidden print:max-w-none print:max-h-none print:border-0 print:shadow-none"
      >
        {/* Modal Header (Hidden when printing) */}
        <header className="px-5 py-3.5 bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-3 print:hidden">
          <div>
            <h2 id="qr-flyer-modal-title" className="font-headline text-headline-md text-light-on-surface">
              {mode === 'batch'
                ? `Batch Room QR Flyers (${suites.length} Suites + Front Door)`
                : suiteId === 'arrival'
                ? 'After-Hours Front Door QR Flyer'
                : `Suite ${suiteId} Printable QR Room Flyer`}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Real scannable QR codes pointing to <span className="font-mono text-light-primary">{baseUrl}</span>
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {mode === 'single' && (
              <button
                type="button"
                disabled={downloading}
                onClick={() => void handleDownloadPng()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-md cursor-pointer"
              >
                <AppIcon name="download" size={16} />
                {downloading ? 'Exporting...' : 'Download PNG (1024px)'}
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md cursor-pointer"
            >
              <AppIcon name="print" size={16} />
              Print {mode === 'batch' ? 'All Flyers' : 'Flyer'}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close flyer preview"
              className="w-9 h-9 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
            >
              <AppIcon name="close" size={19} />
            </button>
          </div>
        </header>

        {/* Scrollable Printable Canvas */}
        <div className="flex-1 overflow-y-auto p-6 bg-light-surface-container-low print:p-0 print:bg-white print:overflow-visible">
          {mode === 'single' ? (
            <SingleFlyerCard target={suiteId} suiteType={selectedSuite?.type} baseUrl={baseUrl} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5 print:grid-cols-2 print:gap-4">
              <SingleFlyerCard target="arrival" baseUrl={baseUrl} compact />
              {suites.map(s => (
                <SingleFlyerCard key={s.id} target={s.id} suiteType={s.type} baseUrl={baseUrl} compact />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
