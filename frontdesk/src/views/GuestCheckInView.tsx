import React, { useEffect, useState } from 'react';
import { AppIcon, IconBadge } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { useProperty } from '../context/PropertyContext';

export const GuestCheckInView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const { suites, checkInPrefill, navigate, completeGuestCheckIn } = useProperty();

  const cleanSuites = suites.filter(s => s.status === 'clean');
  const defaultSuiteId =
    checkInPrefill?.suiteId && suites.some(s => s.id === checkInPrefill.suiteId)
      ? checkInPrefill.suiteId
      : cleanSuites[0]?.id ?? 9;

  const [suiteId, setSuiteId] = useState<number>(defaultSuiteId);
  const [nights, setNights] = useState<number>(checkInPrefill?.nights ?? 2);
  const [bookingSource, setBookingSource] = useState<string>(checkInPrefill?.channel || 'Walk-In');
  const [guests, setGuests] = useState<string>('2');

  const [guestName, setGuestName] = useState<string>(checkInPrefill?.guestName || 'Elena Martinez');
  const [guestPhone, setGuestPhone] = useState<string>('(713) 555-0194');
  const [idType, setIdType] = useState<string>("Texas Driver's License");
  const [idNumber, setIdNumber] = useState<string>('TX-84920144');
  const [idDob, setIdDob] = useState<string>('04/12/1991');
  const [vehicle, setVehicle] = useState<string>('White Honda Civic · TX-RKP-4821');

  const [paymentMethod, setPaymentMethod] = useState<string>('Visa •••• 4829');
  const [depositStatus, setDepositStatus] = useState<string>('authorized');
  const [keycardCount, setKeycardCount] = useState<string>('2');
  const [policyAgree, setPolicyAgree] = useState<boolean>(true);

  const [idVerified, setIdVerified] = useState<boolean>(false);
  const [keysEncoded, setKeysEncoded] = useState<boolean>(false);
  const [completed, setCompleted] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [confirmClear, setConfirmClear] = useState<boolean>(false);

  useEffect(() => {
    if (checkInPrefill) {
      if (checkInPrefill.suiteId) setSuiteId(checkInPrefill.suiteId);
      if (checkInPrefill.guestName) setGuestName(checkInPrefill.guestName);
      if (checkInPrefill.nights) setNights(checkInPrefill.nights);
      if (checkInPrefill.channel) setBookingSource(checkInPrefill.channel);
      setCompleted(false);
    }
  }, [checkInPrefill]);

  const activeSuite = suites.find(s => s.id === suiteId) || cleanSuites[0] || suites[0];
  const rate = activeSuite?.rate ?? 79;
  const safeNights = Math.max(1, nights);
  const subtotal = rate * safeNights;
  const tax = subtotal * 0.17;
  const total = subtotal + tax;

  const checkoutDate = new Date(2026, 11, 5 + safeNights);
  const checkoutLabel = `${checkoutDate.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })} · 11:00 AM`;

  const handleClearForm = () => {
    if (!confirmClear) {
      setConfirmClear(true);
      return;
    }
    setGuestName('');
    setGuestPhone('');
    setIdNumber('');
    setIdDob('');
    setVehicle('');
    setIdVerified(false);
    setKeysEncoded(false);
    setCompleted(false);
    setFormError('');
    setConfirmClear(false);
  };

  const handleCompleteOrPrint = () => {
    if (completed) {
      navigate('keycard-slip');
      return;
    }
    if (!guestName.trim()) {
      setFormError('Enter the primary guest full name before completing check-in.');
      return;
    }
    setFormError('');
    setIdVerified(true);
    setKeysEncoded(true);
    completeGuestCheckIn({
      suiteId: activeSuite.id,
      guestName: guestName.trim(),
      nights: safeNights,
      paymentMethod,
      holdCollected: true,
    });
    setCompleted(true);
  };

  const selectableSuites = cleanSuites.some(s => s.id === suiteId)
    ? cleanSuites
    : activeSuite
    ? [activeSuite, ...cleanSuites]
    : cleanSuites;

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Contextual Top Header */}
      <header className="sticky top-0 z-20 bg-light-surface border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <button
            type="button"
            onClick={() => navigate('front-desk')}
            aria-label="Back to Front Desk"
            className="inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container-lowest text-light-on-surface-variant border border-light-outline-variant hover:bg-light-surface-container-low hover:text-light-on-surface transition-colors duration-state-change cursor-pointer"
          >
            <AppIcon name="arrow_back" size={17} />
          </button>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="font-headline text-headline-lg text-light-on-surface">
                Guest check-in &amp; verification
              </h1>
              <span
                role="status"
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${
                  idVerified
                    ? 'bg-light-secondary-container text-light-on-secondary-container'
                    : 'bg-status-cleaning-bg text-status-cleaning'
                }`}
              >
                {idVerified ? 'ID Verified' : 'Pending ID check'}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              OYO #90631 · 3101 Sage Rd · Walk-in &amp; reservation intake
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {confirmClear && (
            <button
              type="button"
              onClick={() => setConfirmClear(false)}
              className="px-3 py-2 rounded border border-light-outline-variant text-light-on-surface-variant hover:bg-light-surface-container-low font-label text-label-md cursor-pointer"
            >
              Keep Fields
            </button>
          )}
          <button
            type="button"
            onClick={handleClearForm}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded border transition-colors duration-state-change cursor-pointer ${
              confirmClear
                ? 'bg-light-error-container text-light-on-error-container border-light-error'
                : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
            }`}
          >
            <span className="font-label text-label-lg">
              {confirmClear ? 'Confirm Clear' : 'Clear Form'}
            </span>
          </button>
        </div>
      </header>

      {/* Main Two-Column Content */}
      <main id="main-content" tabIndex={-1} className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start focus:outline-none">
        {/* Left Intake & Verification Steps */}
        <div className="lg:col-span-8 flex flex-col gap-5">
          {/* Step 1: Suite & Stay Details */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <header className="flex items-center justify-between gap-3 pb-3 border-b border-light-outline-variant">
              <div className="flex items-center gap-2.5">
                <IconBadge name="king_bed" tone="crimson" size="sm" />
                <h2 className="font-headline text-headline-md text-light-on-surface">Suite &amp; stay details</h2>
              </div>
              <span className="font-mono text-mono-sm text-light-secondary tabular-nums">
                {cleanSuites.length} CLEAN SUITES
              </span>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5 md:col-span-2">
                <label htmlFor="suite-select" className="font-label text-label-lg text-light-on-surface">
                  Assigned suite
                </label>
                <select
                  id="suite-select"
                  value={suiteId}
                  onChange={e => {
                    setSuiteId(Number(e.target.value));
                    setCompleted(false);
                  }}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  {selectableSuites.map(s => (
                    <option key={s.id} value={s.id}>
                      Suite {s.id} · {s.type} · Rooms {s.wing} (${s.rate}/night)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="stay-nights" className="font-label text-label-lg text-light-on-surface">
                  Length of stay (nights)
                </label>
                <input
                  id="stay-nights"
                  type="number"
                  min={1}
                  max={30}
                  value={nights}
                  onChange={e => setNights(Math.max(1, Number(e.target.value || 1)))}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="booking-source" className="font-label text-label-lg text-light-on-surface">
                  Booking channel
                </label>
                <select
                  id="booking-source"
                  value={bookingSource}
                  onChange={e => setBookingSource(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  <option value="Walk-In">Walk-In (Front Desk)</option>
                  <option value="OYO Direct">OYO Direct Reservation</option>
                  <option value="Expedia">Expedia</option>
                  <option value="Booking.com">Booking.com</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="guest-adults" className="font-label text-label-lg text-light-on-surface">
                  Guests
                </label>
                <select
                  id="guest-adults"
                  value={guests}
                  onChange={e => setGuests(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  <option value="1">1 Adult</option>
                  <option value="2">2 Adults</option>
                  <option value="3">2 Adults, 1 Child</option>
                  <option value="4">4 Guests (2-Queen Max)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="checkout-time" className="font-label text-label-lg text-light-on-surface">
                  Scheduled check-out
                </label>
                <input
                  id="checkout-time"
                  type="text"
                  readOnly
                  value={checkoutLabel}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface-variant"
                />
              </div>
            </div>
          </section>

          {/* Step 2: Guest Identity & Government ID Verification */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <header className="flex items-center justify-between gap-3 pb-3 border-b border-light-outline-variant">
              <div className="flex items-center gap-2.5">
                <IconBadge name="verified_user" tone="crimson" size="sm" />
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Guest identity &amp; ID verification
                </h2>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                  idVerified
                    ? 'bg-light-secondary-container text-light-on-secondary-container'
                    : 'bg-light-surface-container text-light-on-surface-variant'
                }`}
              >
                {idVerified ? 'ID Verified' : 'Unverified'}
              </span>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="guest-name" className="font-label text-label-lg text-light-on-surface">
                  Primary guest full name
                </label>
                <input
                  id="guest-name"
                  type="text"
                  autoComplete="name"
                  value={guestName}
                  onChange={e => {
                    setGuestName(e.target.value);
                    setFormError('');
                    setConfirmClear(false);
                  }}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="guest-phone" className="font-label text-label-lg text-light-on-surface">
                  Mobile phone
                </label>
                <input
                  id="guest-phone"
                  type="tel"
                  autoComplete="tel"
                  value={guestPhone}
                  onChange={e => setGuestPhone(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="id-type" className="font-label text-label-lg text-light-on-surface">
                  Government ID type
                </label>
                <select
                  id="id-type"
                  value={idType}
                  onChange={e => setIdType(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  <option value="Texas Driver's License">Texas Driver&apos;s License</option>
                  <option value="US Passport">US Passport</option>
                  <option value="State Photo ID">State Photo ID</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="id-number" className="font-label text-label-lg text-light-on-surface">
                  ID number
                </label>
                <input
                  id="id-number"
                  type="text"
                  value={idNumber}
                  onChange={e => setIdNumber(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="id-dob" className="font-label text-label-lg text-light-on-surface">
                  Date of birth (21+ required)
                </label>
                <input
                  id="id-dob"
                  type="text"
                  value={idDob}
                  onChange={e => setIdDob(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="guest-vehicle" className="font-label text-label-lg text-light-on-surface">
                  Vehicle &amp; license plate
                </label>
                <input
                  id="guest-vehicle"
                  type="text"
                  value={vehicle}
                  onChange={e => setVehicle(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                />
              </div>
            </div>

            {/* Interactive ID Scan & Match Box */}
            <div className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <IconBadge name="badge" tone={idVerified ? 'emerald' : 'neutral'} size="lg" />
                <div>
                  <p className="font-label text-label-lg text-light-on-surface">Photo ID &amp; age verification</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    {idVerified
                      ? `Photo ID & 21+ age requirement matched to ${guestName || 'guest'}.`
                      : 'Confirm physical ID matches guest name, photo, and 21+ requirement.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIdVerified(true)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-light-secondary text-light-on-secondary hover:opacity-90 transition-opacity duration-state-change cursor-pointer"
              >
                <AppIcon name="check_circle" size={17} />
                <span className="font-label text-label-lg">
                  {idVerified ? 'ID Matched' : 'Verify & Match ID'}
                </span>
              </button>
            </div>
          </section>

          {/* Step 3: Payment, Deposit & Keycard Issuance */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <header className="flex items-center justify-between gap-3 pb-3 border-b border-light-outline-variant">
              <div className="flex items-center gap-2.5">
                <IconBadge name="credit_card" tone="crimson" size="sm" />
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Deposit &amp; keycard encoding
                </h2>
              </div>
              <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">$50.00 HOLD</span>
            </header>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="payment-method" className="font-label text-label-lg text-light-on-surface">
                  Payment method
                </label>
                <select
                  id="payment-method"
                  value={paymentMethod}
                  onChange={e => setPaymentMethod(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  <option value="Visa •••• 4829">Visa •••• 4829 (Chip)</option>
                  <option value="Cash + $50 Deposit">Cash + $50 Deposit</option>
                  <option value="OTA Virtual Card">OTA Virtual Card</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="deposit-status" className="font-label text-label-lg text-light-on-surface">
                  Incidental hold
                </label>
                <select
                  id="deposit-status"
                  value={depositStatus}
                  onChange={e => setDepositStatus(e.target.value)}
                  className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                >
                  <option value="authorized">$50.00 Authorized</option>
                  <option value="cash">$50.00 Cash Collected</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="keycard-count" className="font-label text-label-lg text-light-on-surface">
                  Keycards to encode
                </label>
                <div className="flex items-center gap-2">
                  <select
                    id="keycard-count"
                    value={keycardCount}
                    onChange={e => setKeycardCount(e.target.value)}
                    className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                  >
                    <option value="1">1 key</option>
                    <option value="2">2 keys</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => setKeysEncoded(true)}
                    className={`px-3 py-2 rounded font-label text-label-lg cursor-pointer ${
                      keysEncoded
                        ? 'bg-light-secondary-container text-light-on-secondary-container'
                        : 'bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container'
                    }`}
                  >
                    {keysEncoded ? 'Encoded' : 'Encode'}
                  </button>
                </div>
              </div>
            </div>

            <label className="flex items-start gap-2.5 pt-2 cursor-pointer">
              <input
                type="checkbox"
                checked={policyAgree}
                onChange={e => setPolicyAgree(e.target.checked)}
                className="mt-0.5 rounded border-light-outline text-light-primary focus:ring-light-primary"
              />
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Guest acknowledged OYO #90631 quiet hours (10 PM), 11:00 AM check-out, and 100% smoke-free suite
                policy.
              </span>
            </label>
          </section>
        </div>

        {/* Right Sticky Verification & Folio Summary */}
        <aside className="lg:col-span-4 flex flex-col gap-4">
          <article className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-5">
            <header className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">Verification summary</h2>
                <p className="font-mono text-mono-sm text-light-primary tabular-nums mt-0.5">
                  Suite {activeSuite.id} · {activeSuite.type}
                </p>
              </div>
            </header>

            {/* Live Readiness Checklist */}
            <ul className="flex flex-col gap-2.5">
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-body text-body-sm text-light-on-surface">
                  <AppIcon name="check_circle" size={17} duotone className="text-light-secondary" />
                  Suite inspected &amp; clean
                </span>
                <span className="font-mono text-mono-sm text-light-secondary">PASS</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-body text-body-sm text-light-on-surface">
                  <AppIcon
                    name={idVerified ? 'check_circle' : 'pending'}
                    size={17}
                    duotone
                    className={idVerified ? 'text-light-secondary' : 'text-status-cleaning'}
                  />
                  Government ID verified
                </span>
                <span
                  className={`font-mono text-mono-sm ${
                    idVerified ? 'text-light-secondary' : 'text-status-cleaning'
                  }`}
                >
                  {idVerified ? 'PASS' : 'WAIT'}
                </span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-body text-body-sm text-light-on-surface">
                  <AppIcon name="check_circle" size={17} duotone className="text-light-secondary" />
                  $50.00 hold authorized
                </span>
                <span className="font-mono text-mono-sm text-light-secondary">PASS</span>
              </li>
              <li className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-body text-body-sm text-light-on-surface">
                  <AppIcon
                    name={keysEncoded ? 'check_circle' : 'pending'}
                    size={17}
                    duotone
                    className={keysEncoded ? 'text-light-secondary' : 'text-status-cleaning'}
                  />
                  Keycards encoded
                </span>
                <span
                  className={`font-mono text-mono-sm ${
                    keysEncoded ? 'text-light-secondary' : 'text-status-cleaning'
                  }`}
                >
                  {keysEncoded ? 'PASS' : 'WAIT'}
                </span>
              </li>
            </ul>

            {/* Stay Folio Breakdown */}
            <div className="pt-4 border-t border-light-outline-variant flex flex-col gap-2">
              <div className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant">
                <span>
                  {safeNights} night{safeNights > 1 ? 's' : ''} × ${rate.toFixed(2)}
                </span>
                <span className="font-mono text-mono-sm tabular-nums text-light-on-surface">
                  ${subtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant">
                <span>Houston &amp; TX occupancy tax (17%)</span>
                <span className="font-mono text-mono-sm tabular-nums text-light-on-surface">${tax.toFixed(2)}</span>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant">
                <span className="font-headline text-title-sm text-light-on-surface">Total due</span>
                <span className="font-headline text-headline-md text-light-on-surface tabular-nums">
                  ${total.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center justify-between font-body text-body-sm text-light-on-surface-variant">
                <span>Refundable deposit hold</span>
                <span className="font-mono text-mono-sm tabular-nums text-light-on-surface">$50.00</span>
              </div>
            </div>

            {/* Primary Action */}
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="button"
                onClick={handleCompleteOrPrint}
                disabled={!policyAgree}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 transition-colors duration-state-change cursor-pointer shadow-sm"
              >
                <AppIcon name={completed ? 'badge' : 'key'} size={17} />
                <span className="font-label text-label-lg">
                  {completed ? 'Print Keycard Slip' : 'Complete Check-In'}
                </span>
              </button>
              {formError && (
                <p role="alert" className="font-body text-body-sm text-light-error text-center">
                  {formError}
                </p>
              )}
              {completed && (
                <p role="status" aria-live="polite" className="font-body text-body-sm text-light-secondary text-center">
                  Checked in! Keycard slip ready for Suite {activeSuite.id}.
                </p>
              )}
            </div>
          </article>
        </aside>
      </main>
    </div>
  );
};
