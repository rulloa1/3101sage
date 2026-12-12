import React, { useState } from 'react';
import { AppIcon, IconBadge } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { useProperty } from '../context/PropertyContext';
import { OYO_LISTING } from '../data/oyoListing';
import { PROPERTY_MEDIA } from '../data/propertyMedia';
import { getSuiteSide } from '../lib/folioMath';

export const ShiftReportView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const {
    suites,
    shiftCheckins,
    shiftCheckouts,
    shiftTurned,
    shiftCollected,
    shiftCardCollected,
    shiftCashCollected,
    tickets,
    navigate,
  } = useProperty();

  const cleanCount = suites.filter(s => s.status === 'clean').length;
  const occupiedCount = suites.filter(s => s.status === 'occupied').length;
  const dirtyCount = suites.filter(s => s.status === 'dirty' || s.status === 'cleaning').length;
  const activeMaint = tickets.filter(t => !t.resolved).length;

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">PM Shift Report</h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Live handoff summary · OYO #90631 · 3101 Sage Rd
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
        >
          <AppIcon name="print" size={17} />
          Print Handoff
        </button>
      </header>

      <main id="main-content" tabIndex={-1} className="p-6 flex flex-col gap-6 focus:outline-none">
        <section className="relative rounded-md overflow-hidden border border-light-outline-variant bg-[#18181B] shadow-sm">
          <img
            src={PROPERTY_MEDIA.lobbyConcierge}
            alt="OYO Houston Galleria reception desk"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover opacity-50"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#121316]/90 via-[#121316]/70 to-[#121316]/35" />
          <div className="relative z-10 px-6 py-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="font-mono text-[11px] text-white/80">PM SHIFT HANDOFF · DEC 5</p>
              <h2 className="font-headline text-headline-lg text-white mt-0.5">
                3101 Sage Rd · Shift Operations Summary
              </h2>
            </div>
            <p className="font-mono text-mono-sm text-white/85 tabular-nums">
              {occupiedCount} Occupied · {cleanCount} Clean · {activeMaint} Active Holds
            </p>
          </div>
        </section>

        <section className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-sm uppercase text-light-outline">Shift Check-Ins</p>
            <p className="font-headline text-headline-lg text-light-on-surface tabular-nums mt-1">{shiftCheckins}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {occupiedCount} total occupied
            </p>
          </article>
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-sm uppercase text-light-outline">Check-Outs &amp; Turned</p>
            <p className="font-headline text-headline-lg text-light-secondary tabular-nums mt-1">
              {shiftCheckouts} / {shiftTurned}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {cleanCount} clean · {dirtyCount} pending
            </p>
          </article>
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-sm uppercase text-light-outline">Drawer Total</p>
            <p className="font-headline text-headline-lg text-light-primary tabular-nums mt-1">
              ${shiftCollected.toFixed(2)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant tabular-nums mt-1">
              Card ${shiftCardCollected.toFixed(2)} · Cash ${shiftCashCollected.toFixed(2)}
            </p>
          </article>
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-sm uppercase text-light-outline">Active Holds</p>
            <p className="font-headline text-headline-lg text-status-maint tabular-nums mt-1">{activeMaint}</p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">Maint &amp; DND suites</p>
          </article>
        </section>

        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">Ready for Night Audit?</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Review open balances on Cash &amp; Folios before posting the Dec 5 business date.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('cash-folios')}
              className="px-4 py-2 rounded border border-light-outline-variant text-light-on-surface font-label text-label-lg cursor-pointer hover:bg-light-surface-container-low"
            >
              Review Folios
            </button>
            <button
              type="button"
              onClick={() => navigate('property-audit')}
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-lg cursor-pointer hover:bg-light-primary-container"
            >
              Open Property Audit
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export const OwnerShowcaseView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const { suites, shiftCollected, reservations, navigate, openCheckInWithPrefill, submitPublicEnquiry } = useProperty();

  const [photoIndex, setPhotoIndex] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [selectedCategory, setSelectedCategory] = useState(OYO_LISTING.roomCategories[0].name);
  const [enqName, setEnqName] = useState('');
  const [enqPhone, setEnqPhone] = useState('');
  const [enqEmail, setEnqEmail] = useState('');
  const [enqSubmitted, setEnqSubmitted] = useState(false);

  const oyoSuites = suites.filter(s => getSuiteSide(s) === 'oyo');
  const total = oyoSuites.length || 1;
  const occupied = oyoSuites.filter(s => s.status === 'occupied').length;
  const cleanSuites = oyoSuites.filter(s => s.status === 'clean');
  const occPct = Math.round((occupied / total) * 100);
  const adr = 84.02;
  const revPar = Number(((occupied / total) * adr).toFixed(2));

  const currentPhoto = OYO_LISTING.photos[photoIndex] ?? OYO_LISTING.photos[0];

  const markImageFailed = (url: string) => {
    setFailedImages(prev => (prev[url] ? prev : { ...prev, [url]: true }));
  };

  const handleEnquirySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!enqName.trim() || !enqPhone.trim()) return;
    submitPublicEnquiry({
      guestName: enqName.trim(),
      phone: enqPhone.trim(),
      email: enqEmail.trim() || undefined,
      dates: 'Sat, 5 Dec–Sun, 6 Dec',
      roomCategory: selectedCategory,
    });
    setEnqName('');
    setEnqPhone('');
    setEnqEmail('');
    setEnqSubmitted(true);
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div>
            <h1 className="font-headline text-headline-lg text-light-on-surface">
              {OYO_LISTING.name}
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Owner Showcase &amp; Public OYO #{OYO_LISTING.propertyId} Listing · {OYO_LISTING.address}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => navigate('guest-portal')}
            className="px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer"
          >
            Guest QR Portal
          </button>
          <button
            type="button"
            onClick={() => navigate('front-desk')}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
          >
            Back to Front Desk
          </button>
        </div>
      </header>

      <main id="main-content" tabIndex={-1} className="p-6 flex flex-col gap-6 focus:outline-none">
        {/* Editorial Property Hero Banner */}
        <section className="relative rounded-md overflow-hidden border border-light-outline-variant bg-[#18181B] shadow-sm min-h-[190px] flex items-end">
          <img
            src={PROPERTY_MEDIA.galleriaSkyline}
            alt="OYO Hotel & Apartments Houston Galleria skyline and courtyard pool"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#121316]/92 via-[#121316]/55 to-[#121316]/25" />
          <div className="relative z-10 w-full p-6 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="font-mono text-[11px] text-white/80 tracking-wide">
                OYO PROPERTY #{OYO_LISTING.propertyId} · HOSTING SINCE {OYO_LISTING.hostingSince.toUpperCase()}
              </p>
              <h2 className="font-headline text-display-lg text-white mt-1 text-balance">
                {OYO_LISTING.name}
              </h2>
              <p className="font-body text-body-md text-white/85 mt-1.5">
                {OYO_LISTING.address} · 10 minutes from The Galleria · {OYO_LISTING.coupleStaysBadge}
              </p>
            </div>
            <button
              type="button"
              onClick={() => openCheckInWithPrefill({ suiteId: cleanSuites[0]?.id ?? 9 })}
              className="px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg shadow-md cursor-pointer shrink-0"
            >
              Book Direct Suite
            </button>
          </div>
        </section>

        {/* Executive KPI Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-sm uppercase text-light-outline">Live Occupancy</p>
            <p className="font-headline text-display-lg text-light-tertiary tabular-nums mt-1">{occPct}%</p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {occupied} of {oyoSuites.length} suites occupied · {cleanSuites.length} clean
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-sm uppercase text-light-outline">RevPAR / ADR</p>
            <p className="font-headline text-display-lg text-light-primary tabular-nums mt-1">
              ${revPar.toFixed(2)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              Direct ADR ${adr.toFixed(2)} · OYO OTA $132
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-sm uppercase text-light-outline">Shift Revenue</p>
            <p className="font-headline text-display-lg text-light-secondary tabular-nums mt-1">
              ${shiftCollected.toFixed(2)}
            </p>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {reservations.filter(r => r.group === 'arrivals').length} arrivals queued today
            </p>
          </article>

          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm">
            <p className="font-label text-label-sm uppercase text-light-outline">OYO Public Rating</p>
            <div className="flex items-baseline gap-2 mt-1">
              <p className="font-headline text-display-lg text-light-primary tabular-nums">
                {OYO_LISTING.rating}
              </p>
              <span className="font-label text-label-lg text-light-secondary">
                {OYO_LISTING.ratingLabel}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-1">
              {OYO_LISTING.ratingCount} ratings · Hosting since {OYO_LISTING.hostingSince}
            </p>
          </article>
        </section>

        {/* Property Photo Gallery + Listing Overview */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          <article className="xl:col-span-7 bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm flex flex-col">
            <div className="relative aspect-[16/10] bg-light-surface-container-low overflow-hidden">
              {!failedImages[currentPhoto.url] ? (
                <img
                  src={currentPhoto.url}
                  alt={currentPhoto.caption}
                  referrerPolicy="no-referrer"
                  onError={() => markImageFailed(currentPhoto.url)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-light-primary text-light-on-primary flex flex-col items-center justify-center p-6 text-center gap-2">
                  <AppIcon name="apartment" size={38} className="opacity-85" />
                  <p className="font-headline text-title-md">{OYO_LISTING.name}</p>
                  <p className="font-mono text-mono-sm opacity-80">{OYO_LISTING.address}</p>
                </div>
              )}

              <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 flex items-center justify-between pointer-events-none">
                <button
                  type="button"
                  onClick={() =>
                    setPhotoIndex(prev => (prev - 1 + OYO_LISTING.photos.length) % OYO_LISTING.photos.length)
                  }
                  aria-label="Previous property photo"
                  className="pointer-events-auto w-9 h-9 rounded-full bg-light-surface/90 text-light-on-surface border border-light-outline-variant flex items-center justify-center hover:bg-light-surface cursor-pointer shadow-sm"
                >
                  <AppIcon name="chevron_left" size={19} />
                </button>
                <button
                  type="button"
                  onClick={() => setPhotoIndex(prev => (prev + 1) % OYO_LISTING.photos.length)}
                  aria-label="Next property photo"
                  className="pointer-events-auto w-9 h-9 rounded-full bg-light-surface/90 text-light-on-surface border border-light-outline-variant flex items-center justify-center hover:bg-light-surface cursor-pointer shadow-sm"
                >
                  <AppIcon name="chevron_right" size={19} />
                </button>
              </div>

              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2">
                <span className="px-2.5 py-1 rounded bg-light-surface/90 text-light-on-surface font-body text-body-sm border border-light-outline-variant truncate">
                  {currentPhoto.caption}
                </span>
                <span className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-mono text-mono-sm tabular-nums shrink-0">
                  {photoIndex + 1} / {OYO_LISTING.photos.length}
                </span>
              </div>
            </div>

            {/* Thumbnail Strip */}
            <div className="p-3 bg-light-surface-container-low border-t border-light-outline-variant grid grid-cols-4 gap-2.5">
              {OYO_LISTING.photos.map((photo, idx) => (
                <button
                  key={photo.url}
                  type="button"
                  onClick={() => setPhotoIndex(idx)}
                  className={`relative aspect-[16/9] rounded overflow-hidden border-2 transition-colors cursor-pointer ${
                    idx === photoIndex ? 'border-light-primary' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  {!failedImages[photo.url] ? (
                    <img
                      src={photo.url}
                      alt={photo.caption}
                      referrerPolicy="no-referrer"
                      onError={() => markImageFailed(photo.url)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-light-surface-container flex items-center justify-center font-mono text-mono-sm text-light-on-surface-variant">
                      Photo {idx + 1}
                    </div>
                  )}
                </button>
              ))}
            </div>
          </article>

          {/* Description, Highlights & Amenities */}
          <article className="xl:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <span className="font-mono text-mono-sm text-light-primary uppercase">
                  OYO Host · Since {OYO_LISTING.hostingSince}
                </span>
                <span className="font-label text-label-sm px-2.5 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container">
                  {OYO_LISTING.coupleStaysBadge}
                </span>
              </div>

              <h2 className="font-headline text-headline-md text-light-on-surface">
                Property Profile &amp; Amenities
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant leading-relaxed">
                {OYO_LISTING.description}
              </p>

              <div className="pt-2 border-t border-light-outline-variant">
                <p className="font-label text-label-sm uppercase text-light-outline mb-2.5">
                  Standardized Amenities
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {OYO_LISTING.amenities.map(item => (
                    <div
                      key={item.label}
                      className="flex items-center gap-2.5 px-2.5 py-2 rounded bg-light-surface-container-low text-light-on-surface"
                    >
                      <IconBadge name={item.icon} tone="crimson" size="sm" />
                      <span className="font-body text-body-sm truncate">{item.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-light-outline-variant flex items-center justify-between gap-3 flex-wrap text-body-sm text-light-on-surface-variant">
              <span>
                Check-in <strong className="font-mono text-light-on-surface">{OYO_LISTING.checkInTime}</strong> · Check-out{' '}
                <strong className="font-mono text-light-on-surface">{OYO_LISTING.checkOutTime}</strong>
              </span>
              <span className="font-mono text-mono-sm text-light-primary">
                OYO Support: {OYO_LISTING.supportPhone}
              </span>
            </div>
          </article>
        </section>

        {/* Published OYO Room Categories & Direct Rate Parity */}
        <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Published OYO Room Categories vs. Direct Clean Inventory
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                Live OYO OTA listing currently shows Sold Out at $132 ($188 list, 29% off + $22 taxes) while{' '}
                <strong className="text-light-primary">{cleanSuites.length} direct suites</strong> are clean and bookable at the desk.
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('reservations')}
              className="px-3.5 py-2 rounded border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer"
            >
              Manage Reservations
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {OYO_LISTING.roomCategories.map(cat => {
              const matchingClean = cleanSuites.filter(s => cat.matchingDirectTypes.includes(s.type));
              const directSample = matchingClean[0];
              return (
                <article
                  key={cat.id}
                  className="rounded-md border border-light-outline-variant bg-light-surface-container-low/60 overflow-hidden flex flex-col justify-between"
                >
                  <div>
                    <div className="relative h-36 bg-light-surface-container overflow-hidden">
                      {!failedImages[cat.image] ? (
                        <img
                          src={cat.image}
                          alt={cat.name}
                          referrerPolicy="no-referrer"
                          onError={() => markImageFailed(cat.image)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-light-on-surface-variant font-label text-label-md">
                          {cat.name}
                        </div>
                      )}
                      <span className="absolute top-2.5 right-2.5 px-2 py-0.5 rounded bg-light-error-container text-light-on-error-container font-label text-label-sm">
                        OTA: {cat.otaStatus}
                      </span>
                    </div>

                    <div className="p-4 flex flex-col gap-2">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="font-headline text-title-sm text-light-on-surface">{cat.name}</h3>
                          <p className="font-mono text-mono-sm text-light-on-surface-variant">{cat.size}</p>
                        </div>
                        <div className="text-right">
                          <div className="flex items-baseline justify-end gap-1.5">
                            <span className="font-headline text-title-md text-light-on-surface tabular-nums">
                              ${cat.otaPrice}
                            </span>
                            <span className="font-mono text-mono-sm text-light-outline line-through tabular-nums">
                              ${cat.listPrice}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-light-on-surface-variant">
                            {cat.discountLabel} · +${cat.taxesAndFees} taxes
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {cat.amenities.map(am => (
                          <span
                            key={am}
                            className="px-2 py-0.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-[12px] text-light-on-surface-variant"
                          >
                            {am}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-t border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-between gap-2">
                    <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                      {matchingClean.length} clean direct
                    </span>
                    <button
                      type="button"
                      disabled={!directSample}
                      onClick={() => {
                        if (!directSample) return;
                        openCheckInWithPrefill({
                          suiteId: directSample.id,
                          nights: 1,
                          channel: 'OYO Direct',
                        });
                      }}
                      className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary disabled:opacity-45 font-label text-label-sm cursor-pointer hover:bg-light-primary-container"
                    >
                      {directSample ? `Book Suite #${directSample.id} ($${directSample.rate})` : 'No Clean Match'}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Bottom 3-Part Grid: Landmarks + Reviews + Policies & Enquiry */}
        <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
          {/* Location & Transportation */}
          <article className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-3">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Location &amp; Nearby Houston
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                3101 Sage Rd · Galleria corridor distances
              </p>
            </div>
            <ul className="divide-y divide-light-outline-variant">
              {OYO_LISTING.landmarks.map(lm => (
                <li key={lm.name} className="py-2.5 flex items-center justify-between gap-3">
                  <span className="flex items-center gap-2.5 min-w-0">
                    <IconBadge name={lm.icon} tone="navy" size="sm" />
                    <span className="font-body text-body-sm text-light-on-surface truncate">{lm.name}</span>
                  </span>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant shrink-0 tabular-nums">
                    {lm.distance}
                  </span>
                </li>
              ))}
            </ul>
          </article>

          {/* Ratings & Verified Guest Review */}
          <article className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-headline-md text-light-on-surface">Ratings &amp; Reviews</h2>
                <span className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-mono text-mono-sm tabular-nums">
                  {OYO_LISTING.rating} ★ · {OYO_LISTING.ratingCount}
                </span>
              </div>

              <div className="space-y-2">
                {OYO_LISTING.ratingBreakdown.map(row => (
                  <div key={row.stars} className="flex items-center gap-2.5">
                    <span className="w-8 font-mono text-mono-sm text-light-on-surface tabular-nums">
                      {row.stars} ★
                    </span>
                    <div className="flex-1 h-2 rounded-full bg-light-surface-container overflow-hidden">
                      <div
                        className="h-full bg-light-primary rounded-full"
                        style={{ width: `${row.pct}%` }}
                      />
                    </div>
                    <span className="w-9 text-right font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                      {row.pct}%
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 rounded bg-light-surface-container-low border border-light-outline-variant flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-label text-label-lg text-light-on-surface">
                    {OYO_LISTING.featuredReview.author}
                  </p>
                  <p className="font-mono text-[11px] text-light-on-surface-variant">
                    Verified Stay · {OYO_LISTING.featuredReview.date}
                  </p>
                </div>
                <span className="px-2 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container font-mono text-mono-sm">
                  {OYO_LISTING.featuredReview.stars}.0 ★
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">
                &ldquo;{OYO_LISTING.featuredReview.quote}&rdquo;
              </p>
            </div>
          </article>

          {/* Hotel Policies & Direct Listing Enquiry */}
          <article className="xl:col-span-4 bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Hotel Policies &amp; Direct Enquiry
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant leading-relaxed">
                {OYO_LISTING.idPolicy}
              </p>
            </div>

            <form onSubmit={handleEnquirySubmit} className="pt-3 border-t border-light-outline-variant flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-mono-sm font-mono text-light-on-surface-variant">
                <span>Sat, 5 Dec–Sun, 6 Dec</span>
                <span>$132 + $22 tax</span>
              </div>

              <select
                value={selectedCategory}
                onChange={e => setSelectedCategory(e.target.value)}
                aria-label="Room category"
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface"
              >
                {OYO_LISTING.roomCategories.map(c => (
                  <option key={c.id} value={c.name}>
                    {c.name} ({c.size})
                  </option>
                ))}
              </select>

              <div>
                <label htmlFor="enq-name" className="sr-only">
                  Full name
                </label>
                <input
                  id="enq-name"
                  type="text"
                  required
                  autoComplete="name"
                  value={enqName}
                  onChange={e => {
                    setEnqName(e.target.value);
                    setEnqSubmitted(false);
                  }}
                  placeholder="Full name *"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="px-2.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-low font-mono text-mono-sm text-light-on-surface">
                  +1
                </span>
                <label htmlFor="enq-phone" className="sr-only">
                  Mobile number
                </label>
                <input
                  id="enq-phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  value={enqPhone}
                  onChange={e => {
                    setEnqPhone(e.target.value);
                    setEnqSubmitted(false);
                  }}
                  placeholder="Mobile number *"
                  className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm font-mono text-light-on-surface"
                />
              </div>

              <div>
                <label htmlFor="enq-email" className="sr-only">
                  Email address (optional)
                </label>
                <input
                  id="enq-email"
                  type="email"
                  autoComplete="email"
                  value={enqEmail}
                  onChange={e => setEnqEmail(e.target.value)}
                  placeholder="Email address (optional)"
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg cursor-pointer"
              >
                Send Enquiry to Front Desk
              </button>

              {enqSubmitted && (
                <div
                  role="status"
                  aria-live="polite"
                  className="p-2.5 rounded bg-light-secondary-container/70 text-light-on-secondary-container text-body-sm flex items-center justify-between gap-2"
                >
                  <span>Enquiry synced to Messages inbox.</span>
                  <button
                    type="button"
                    onClick={() => navigate('messages')}
                    className="font-label text-label-sm underline cursor-pointer shrink-0"
                  >
                    Open Inbox
                  </button>
                </div>
              )}
            </form>
          </article>
        </section>
      </main>
    </div>
  );
};
