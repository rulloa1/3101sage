import React, { useEffect, useRef, useState } from 'react';
import { AppIcon, IconBadge } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { OyoBrandMark } from '../components/OyoBrandMark';
import {
  formatFirestoreTime,
  type LiveQrMessage,
  useFirebaseQr,
} from '../context/FirebaseQrContext';
import { useProperty } from '../context/PropertyContext';
import { OYO_LISTING, OYO_REAL_PHOTOS } from '../data/oyoListing';
import { buildSuiteQrUrl } from '../lib/qrLinks';

interface GuestPortalViewProps {
  onOpenMobileNav?: () => void;
  standaloneMode?: boolean;
  lockedSuiteId?: number;
  lockedChannel?: 'room_qr' | 'door_qr';
}

export const GuestPortalView: React.FC<GuestPortalViewProps> = ({
  onOpenMobileNav,
  standaloneMode = false,
  lockedSuiteId,
  lockedChannel,
}) => {
  const { suites, threads, sendMessage, keycardDraft, completeGuestCheckIn, navigate } = useProperty();
  const {
    user,
    authError,
    signInWithGoogle,
    signOutUser,
    liveSessions,
    buildGuestSessionId,
    submitGuestQrCheckIn,
    sendLiveQrMessage,
    subscribeToSessionMessages,
  } = useFirebaseQr();

  const activeSuiteId = lockedSuiteId !== undefined ? lockedSuiteId : keycardDraft.suiteId ?? 9;
  const activeChannel: 'room_qr' | 'door_qr' =
    lockedChannel ?? (activeSuiteId === 0 ? 'door_qr' : 'room_qr');
  const suiteInfo = suites.find(s => s.id === activeSuiteId);

  const [tab, setTab] = useState<'checkin' | 'chat' | 'info'>('checkin');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [guestName, setGuestName] = useState<string>(
    standaloneMode ? '' : keycardDraft.guestName || 'Elena Martinez'
  );
  const [guestPhone, setGuestPhone] = useState<string>(standaloneMode ? '' : '(713) 555-0194');
  const [idVerified, setIdVerified] = useState<boolean>(false);
  const [localUnlocked, setLocalUnlocked] = useState<boolean>(false);
  const [submittingCheckIn, setSubmittingCheckIn] = useState(false);
  const [checkInFeedback, setCheckInFeedback] = useState<string>('');
  const [chatInput, setChatInput] = useState<string>('');
  const [chatError, setChatError] = useState<string>('');
  const [liveMessages, setLiveMessages] = useState<LiveQrMessage[]>([]);
  const [sendingMsg, setSendingMsg] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const myLiveSessionId = user
    ? buildGuestSessionId(activeSuiteId, activeChannel, user.uid)
    : null;

  const myLiveSession = myLiveSessionId
    ? liveSessions.find(s => s.sessionId === myLiveSessionId) ?? null
    : null;

  const didAutofillNameRef = useRef(false);
  useEffect(() => {
    if (user?.displayName && !didAutofillNameRef.current) {
      didAutofillNameRef.current = true;
      setGuestName(prev => prev || user.displayName || '');
    }
  }, [user?.displayName]);

  // Only subscribe to messages once the parent qrSession document exists in Firestore
  useEffect(() => {
    if (!myLiveSession || !user) {
      setLiveMessages([]);
      return;
    }
    const unsub = subscribeToSessionMessages(myLiveSession.sessionId, setLiveMessages);
    return unsub;
  }, [myLiveSession?.sessionId, user, subscribeToSessionMessages]);

  useEffect(() => {
    if (tab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [liveMessages, tab]);

  const doorThread = threads.find(t => t.id === 'door-1') || threads[0];
  const isApprovedLive = Boolean(myLiveSession?.deskApproved);
  const displayPin = isApprovedLive
    ? myLiveSession?.doorPin || '••••'
    : localUnlocked && !standaloneMode
    ? keycardDraft.doorPin
    : '••••';

  const handleCompleteCheckIn = async () => {
    if (isApprovedLive) {
      setTab('chat');
      return;
    }
    setCheckInFeedback('');
    setIdVerified(true);

    if (user) {
      setSubmittingCheckIn(true);
      try {
        await submitGuestQrCheckIn({
          suiteId: activeSuiteId,
          channel: activeChannel,
          guestName: guestName.trim() || user.displayName || 'Guest',
          guestPhone: guestPhone.trim(),
          idUploaded: true,
        });
        setCheckInFeedback(
          'Sent live to Front Desk! Stay on this screen—your Door PIN will appear automatically as soon as desk verifies.'
        );
      } catch (err) {
        setCheckInFeedback(err instanceof Error ? err.message : 'Unable to submit live check-in.');
      } finally {
        setSubmittingCheckIn(false);
      }
      return;
    }

    if (!standaloneMode) {
      setLocalUnlocked(true);
      completeGuestCheckIn({
        suiteId: activeSuiteId || 9,
        guestName: guestName.trim() || 'Elena Martinez',
        nights: 2,
        paymentMethod: 'OYO QR Self Check-In',
        holdCollected: true,
      });
      setCheckInFeedback('Preview check-in saved locally. Sign in with Google to sync live across devices.');
    }
  };

  const handleSendGuestMsg = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || sendingMsg) return;
    setChatError('');

    if (user && myLiveSessionId) {
      setSendingMsg(true);
      try {
        await sendLiveQrMessage({
          sessionId: myLiveSessionId,
          suiteId: activeSuiteId,
          channel: activeChannel,
          senderRole: 'guest',
          text,
          guestName: guestName.trim() || user.displayName || 'Guest',
          guestPhone: guestPhone.trim(),
        });
        setChatInput('');
      } catch (err) {
        setChatError(err instanceof Error ? err.message : 'Unable to send message right now.');
      } finally {
        setSendingMsg(false);
      }
      return;
    }

    if (!standaloneMode && doorThread) {
      sendMessage(doorThread.id, 'guest', text);
      setChatInput('');
    }
  };

  const currentUrl = buildSuiteQrUrl(activeChannel === 'door_qr' ? 'arrival' : activeSuiteId);

  return (
    <div className="flex-1 min-w-0 flex flex-col min-h-screen relative overflow-hidden bg-[#121316]">
      {/* Real 3101 Sage Rd Courtyard Pool Backdrop */}
      <div aria-hidden="true" className="absolute inset-0 z-0 pointer-events-none select-none">
        <img
          src={OYO_REAL_PHOTOS.courtyardPool}
          alt=""
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover object-center scale-105 opacity-45"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#121316]/75 via-[#121316]/65 to-[#121316]/88 backdrop-blur-[2px]" />
      </div>

      {/* Top Staff Context Header (hidden when guest opens /suite/:id directly on phone) */}
      {!standaloneMode && (
        <header className="sticky top-0 z-20 bg-light-surface/95 backdrop-blur-sm border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {onOpenMobileNav && <MobileNavButton onClick={onOpenMobileNav} />}
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="font-headline text-headline-lg text-light-on-surface">
                  Guest QR Mobile Portal
                </h1>
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap">
                  {user ? 'Live Cloud Sync Ready' : 'Preview Mode'}
                </span>
              </div>
              <p className="font-mono text-[12px] text-light-on-surface-variant break-all">{currentUrl}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => navigate('messages')}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-lowest text-light-on-surface border border-light-outline-variant hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer"
          >
            <AppIcon name="chat_bubble_outline" size={17} />
            Open Desk Inbox
          </button>
        </header>
      )}

      {/* Centered Mobile Guest Frame */}
      <main
        id="main-content"
        tabIndex={-1}
        className={`relative z-10 flex-1 flex items-start justify-center focus:outline-none ${
          standaloneMode ? 'p-0 sm:p-6' : 'p-4 sm:p-6'
        }`}
      >
        <div
          className={`w-full max-w-md flex flex-col bg-light-surface overflow-hidden ${
            standaloneMode
              ? 'min-h-screen sm:min-h-[700px] sm:border sm:border-white/15 sm:rounded-lg sm:shadow-2xl'
              : 'min-h-[680px] border border-white/15 rounded-lg shadow-2xl'
          }`}
        >
          {/* Compact Mobile Header */}
          <header className="bg-light-surface border-b border-light-outline-variant px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <OyoBrandMark size="sm" />
              <div className="min-w-0">
                <p className="font-headline text-title-sm text-light-on-surface truncate">OYO Galleria #90631</p>
                <p className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums truncate">
                  {activeChannel === 'door_qr' ? '3101 Sage Rd · Front Door' : `3101 Sage Rd · Suite ${activeSuiteId}`}
                </p>
              </div>
            </div>

            <a
              href="tel:8328340203"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container-low shrink-0"
            >
              <AppIcon name="call" size={15} className="text-light-primary" duotone />
              <span className="font-label text-label-sm">Call Desk</span>
            </a>
          </header>

          {/* Guest Google Sign-In Banner for Real-Time Front Desk Sync */}
          <div className="px-4 pt-3">
            {!user ? (
              <div className="p-3 rounded-md bg-light-surface-container-lowest border border-light-primary/30 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-label text-label-md text-light-on-surface">
                    Sign in to connect live with Front Desk
                  </p>
                  <p className="font-body text-[12px] text-light-on-surface-variant">
                    Verifies your stay &amp; enables real-time 2-way chat
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="px-3 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm shrink-0 cursor-pointer"
                >
                  Google Sign-In
                </button>
              </div>
            ) : (
              <div className="px-3 py-2 rounded-md bg-light-secondary-container/60 border border-light-secondary/20 flex items-center justify-between gap-2">
                <span className="font-body text-[12px] text-light-on-secondary-container truncate">
                  Signed in as <strong>{user.displayName || user.email}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="font-label text-[11px] text-light-on-secondary-container underline cursor-pointer shrink-0"
                >
                  Sign out
                </button>
              </div>
            )}
            {authError && (
              <p className="mt-1.5 font-body text-[12px] text-light-error">{authError}</p>
            )}
          </div>

          {/* Tab Switcher */}
          <nav aria-label="Guest portal tabs" className="px-4 pt-3">
            <div
              role="tablist"
              aria-label="Guest services"
              className="grid grid-cols-3 gap-1 p-1 rounded-md bg-light-surface-container-low border border-light-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'checkin'}
                onClick={() => setTab('checkin')}
                className={`min-h-[44px] sm:min-h-0 py-2 px-2 rounded font-label text-label-md cursor-pointer transition-colors ${
                  tab === 'checkin'
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant'
                }`}
              >
                Check-In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'chat'}
                onClick={() => setTab('chat')}
                className={`min-h-[44px] sm:min-h-0 py-2 px-2 rounded font-label text-label-md cursor-pointer transition-colors ${
                  tab === 'chat'
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant'
                }`}
              >
                Desk Chat
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === 'info'}
                onClick={() => setTab('info')}
                className={`min-h-[44px] sm:min-h-0 py-2 px-2 rounded font-label text-label-md cursor-pointer transition-colors ${
                  tab === 'info'
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant'
                }`}
              >
                Hotel Info
              </button>
            </div>
          </nav>

          {/* Panel 1: Self Check-In */}
          {tab === 'checkin' ? (
            <div className="p-4 flex-1 flex flex-col gap-4">
              <section className="relative rounded-md overflow-hidden border border-light-outline-variant bg-[#18181B] shadow-sm min-h-[156px] flex flex-col justify-end">
                <img
                  src={activeChannel === 'door_qr' ? OYO_REAL_PHOTOS.frontEntrance : OYO_REAL_PHOTOS.queenRoom}
                  alt={
                    activeChannel === 'door_qr'
                      ? 'OYO Hotel & Apartments Houston Galleria — 3101 Sage Rd front entrance'
                      : `OYO #90631 Suite ${activeSuiteId} guest room interior`
                  }
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-black/15" />
                <div className="relative z-10 p-4 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="font-headline text-headline-md text-white">
                      {activeChannel === 'door_qr'
                        ? 'After-Hours Front Door'
                        : `Suite ${activeSuiteId} · ${suiteInfo?.type?.replace(' Suite', '') || 'Guest Suite'}`}
                    </h2>
                    <span
                      role="status"
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#DFF5E8] text-[#0D562B] font-label text-label-sm shrink-0"
                    >
                      {isApprovedLive || localUnlocked
                        ? 'Checked In'
                        : myLiveSession?.idUploaded
                        ? 'ID Submitted'
                        : 'Ready'}
                    </span>
                  </div>
                  <p className="font-body text-body-sm text-white/85">
                    Check-in 3:00 PM · Check-out 11:00 AM · Free Wi-Fi &amp; Parking
                  </p>
                </div>
              </section>

              {/* Step 1: Guest Details & Photo ID */}
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm flex flex-col gap-3.5">
                <header className="flex items-center justify-between gap-2">
                  <h3 className="font-headline text-title-sm text-light-on-surface">
                    1. Confirm guest &amp; photo ID
                  </h3>
                  <span
                    className={`font-mono text-mono-sm ${
                      idVerified || myLiveSession?.idUploaded
                        ? 'text-light-secondary'
                        : 'text-status-cleaning'
                    }`}
                  >
                    {idVerified || myLiveSession?.idUploaded ? 'ID AT DESK' : 'REQUIRED'}
                  </span>
                </header>

                <div className="flex flex-col gap-3">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="m-guest-name" className="font-label text-label-sm text-light-on-surface-variant">
                      Full name on reservation
                    </label>
                    <input
                      id="m-guest-name"
                      type="text"
                      autoComplete="name"
                      value={guestName}
                      onChange={e => setGuestName(e.target.value)}
                      placeholder="Your full legal name"
                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="m-guest-phone" className="font-label text-label-sm text-light-on-surface-variant">
                      Mobile number
                    </label>
                    <input
                      id="m-guest-phone"
                      type="tel"
                      autoComplete="tel"
                      value={guestPhone}
                      onChange={e => setGuestPhone(e.target.value)}
                      placeholder="(713) 555-0194"
                      className="w-full rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md font-mono tabular-nums text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
                    />
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIdVerified(true)}
                  className="w-full py-2.5 px-4 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:bg-light-surface-container flex items-center justify-center gap-2 cursor-pointer"
                >
                  <AppIcon
                    name={idVerified || myLiveSession?.idUploaded ? 'check_circle' : 'photo_camera'}
                    size={18}
                    duotone
                    className={
                      idVerified || myLiveSession?.idUploaded ? 'text-light-secondary' : 'text-light-primary'
                    }
                  />
                  <span className="font-label text-label-lg">
                    {idVerified || myLiveSession?.idUploaded
                      ? 'I will show my photo ID at the desk'
                      : 'Agree to show government photo ID at the desk'}
                  </span>
                </button>
              </section>

              {/* Step 2: Door PIN & Wi-Fi */}
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-4 shadow-sm flex flex-col gap-3">
                <h3 className="font-headline text-title-sm text-light-on-surface">2. Door PIN &amp; suite Wi-Fi</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded bg-light-surface-container-low">
                    <p className="font-label text-label-sm text-light-on-surface-variant">Door PIN</p>
                    <p className="font-headline text-headline-md text-light-primary tabular-nums mt-0.5">
                      {displayPin}
                    </p>
                  </div>
                  <div className="p-3 rounded bg-light-surface-container-low">
                    <p className="font-label text-label-sm text-light-on-surface-variant">Wi-Fi · OYO_90631_Guest</p>
                    <p className="font-mono text-mono-md text-light-on-surface mt-1">OYO3101</p>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={submittingCheckIn || (standaloneMode && !user)}
                  onClick={() => void handleCompleteCheckIn()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 transition-colors duration-state-change cursor-pointer shadow-sm"
                >
                  <AppIcon name={isApprovedLive ? 'lock_open' : 'verified_user'} size={18} duotone />
                  <span className="font-label text-label-lg">
                    {submittingCheckIn
                      ? 'Sending to Front Desk...'
                      : isApprovedLive
                      ? `Approved · Door PIN ${displayPin}`
                      : standaloneMode && !user
                      ? 'Sign In Above to Submit Check-In'
                      : 'Submit Check-In to Front Desk'}
                  </span>
                </button>

                {checkInFeedback && (
                  <p
                    role="status"
                    aria-live="polite"
                    className="font-body text-[12px] text-light-secondary text-center leading-snug"
                  >
                    {checkInFeedback}
                  </p>
                )}
              </section>
            </div>
          ) : tab === 'info' ? (
            /* Panel 3: OYO #90631 Hotel Info, Amenities & Policies */
            <div className="p-4 flex-1 flex flex-col gap-3.5 overflow-y-auto">
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm">
                <div className="relative h-44 bg-[#18181B] overflow-hidden">
                  {!heroImgFailed ? (
                    <img
                      src={(OYO_LISTING.photos[activePhotoIndex] ?? OYO_LISTING.photos[0]).url}
                      alt={(OYO_LISTING.photos[activePhotoIndex] ?? OYO_LISTING.photos[0]).caption}
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover object-center"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-light-on-primary font-headline text-title-sm px-4 text-center">
                      {OYO_LISTING.name}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 via-black/35 to-transparent pointer-events-none" />
                  <button
                    type="button"
                    aria-label="Previous property photo"
                    onClick={() => {
                      setHeroImgFailed(false);
                      setActivePhotoIndex(
                        prev => (prev - 1 + OYO_LISTING.photos.length) % OYO_LISTING.photos.length
                      );
                    }}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                  >
                    <AppIcon name="chevron_left" size={18} />
                  </button>
                  <button
                    type="button"
                    aria-label="Next property photo"
                    onClick={() => {
                      setHeroImgFailed(false);
                      setActivePhotoIndex(prev => (prev + 1) % OYO_LISTING.photos.length);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/55 hover:bg-black/75 text-white flex items-center justify-center cursor-pointer"
                  >
                    <AppIcon name="chevron_right" size={18} />
                  </button>
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/65 text-white font-mono text-[11px] tabular-nums">
                    {activePhotoIndex + 1} / {OYO_LISTING.photos.length}
                  </span>
                  <span className="absolute top-2 right-2 px-2 py-0.5 rounded bg-light-secondary text-light-on-secondary font-mono text-[11px] tabular-nums">
                    {OYO_LISTING.rating} ★ ({OYO_LISTING.ratingCount})
                  </span>
                  <p className="absolute bottom-2 left-2.5 right-2.5 font-body text-[11px] text-white/95 truncate">
                    {(OYO_LISTING.photos[activePhotoIndex] ?? OYO_LISTING.photos[0]).caption}
                  </p>
                </div>

                {/* Real 3101 Sage Rd Photo Strip */}
                <div className="px-2.5 py-2 bg-light-surface-container-low border-b border-light-outline-variant flex items-center gap-1.5 overflow-x-auto">
                  {OYO_LISTING.photos.map((photo, idx) => {
                    const isSelected = idx === activePhotoIndex;
                    return (
                      <button
                        key={photo.url}
                        type="button"
                        onClick={() => {
                          setHeroImgFailed(false);
                          setActivePhotoIndex(idx);
                        }}
                        aria-label={`View photo ${idx + 1}: ${photo.caption}`}
                        aria-current={isSelected ? 'true' : undefined}
                        className={`relative w-14 h-10 rounded overflow-hidden shrink-0 border-2 transition-opacity cursor-pointer ${
                          isSelected
                            ? 'border-light-primary opacity-100'
                            : 'border-transparent opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={photo.url}
                          alt={photo.caption}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    );
                  })}
                </div>

                <div className="p-3.5 flex flex-col gap-1.5">
                  <h2 className="font-headline text-title-sm text-light-on-surface">{OYO_LISTING.name}</h2>
                  <p className="font-body text-body-sm text-light-on-surface-variant">{OYO_LISTING.address}</p>
                  <p className="font-mono text-[11px] text-light-primary">
                    Check-in {OYO_LISTING.checkInTime} · Check-out {OYO_LISTING.checkOutTime}
                  </p>
                </div>
              </section>

              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-3.5 shadow-sm flex flex-col gap-2">
                <h3 className="font-headline text-title-sm text-light-on-surface">Property Amenities</h3>
                <div className="grid grid-cols-2 gap-2">
                  {OYO_LISTING.amenities.slice(0, 8).map(item => (
                    <div key={item.label} className="flex items-center gap-2 text-body-sm text-light-on-surface-variant">
                      <IconBadge name={item.icon} tone="crimson" size="sm" />
                      <span className="truncate">{item.label}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-3.5 shadow-sm flex flex-col gap-2">
                <h3 className="font-headline text-title-sm text-light-on-surface">What&apos;s Nearby</h3>
                <div className="space-y-1.5">
                  {OYO_LISTING.landmarks.slice(0, 5).map(lm => (
                    <div key={lm.name} className="flex items-center justify-between text-body-sm">
                      <span className="text-light-on-surface truncate pr-2">{lm.name}</span>
                      <span className="font-mono text-[11px] text-light-on-surface-variant shrink-0">{lm.distance}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-3.5 shadow-sm flex flex-col gap-1.5">
                <h3 className="font-headline text-title-sm text-light-on-surface">ID &amp; Guest Policy</h3>
                <p className="font-body text-[12px] text-light-on-surface-variant leading-relaxed">
                  {OYO_LISTING.idPolicy}
                </p>
                <p className="font-mono text-[11px] text-light-primary pt-1">
                  OYO Assistance: {OYO_LISTING.supportPhone}
                </p>
              </section>
            </div>
          ) : (
            /* Panel 2: Live 2-Way Front Desk Chat */
            <div className="p-4 flex-1 flex flex-col gap-4">
              <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm flex-1 flex flex-col overflow-hidden">
                <header className="p-3.5 border-b border-light-outline-variant flex items-center justify-between">
                  <div>
                    <h2 className="font-headline text-title-sm text-light-on-surface">
                      Front Desk · OYO #90631
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      {user ? 'Real-time cloud sync · 24/7' : 'Sign in above for live chat'}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                    Online
                  </span>
                </header>

                <div className="p-3.5 bg-light-surface-container-low flex-1 flex flex-col gap-3 min-h-[260px] max-h-[340px] overflow-y-auto">
                  <div className="flex flex-col items-start gap-1">
                    <div className="max-w-[85%] px-3 py-2 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface">
                      <p className="font-body text-body-sm">
                        Welcome to OYO #90631 (3101 Sage Rd)! Message us here anytime for door access, towels, or check-in help.
                      </p>
                    </div>
                    <span className="font-mono text-mono-sm text-light-outline">Front Desk</span>
                  </div>

                  {user
                    ? liveMessages.map(m => {
                        const isGuest = m.senderRole === 'guest';
                        return (
                          <div key={m.id} className={`flex flex-col ${isGuest ? 'items-end' : 'items-start'} gap-1`}>
                            <div
                              className={`max-w-[85%] px-3 py-2 rounded-md ${
                                isGuest
                                  ? 'bg-light-primary text-light-on-primary'
                                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
                              }`}
                            >
                              <p className="font-body text-body-sm">{m.text}</p>
                            </div>
                            <span className="font-mono text-mono-sm text-light-outline">
                              {isGuest ? 'You' : 'Front Desk'} · {formatFirestoreTime(m.createdAt)}
                            </span>
                          </div>
                        );
                      })
                    : !standaloneMode &&
                      doorThread?.messages.map((m, idx) => {
                        const isGuest = m.from === 'guest';
                        return (
                          <div key={idx} className={`flex flex-col ${isGuest ? 'items-end' : 'items-start'} gap-1`}>
                            <div
                              className={`max-w-[85%] px-3 py-2 rounded-md ${
                                isGuest
                                  ? 'bg-light-primary text-light-on-primary'
                                  : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
                              }`}
                            >
                              <p className="font-body text-body-sm">{m.text}</p>
                            </div>
                            <span className="font-mono text-mono-sm text-light-outline">
                              {isGuest ? 'You' : 'Front Desk'} · {m.time}
                            </span>
                          </div>
                        );
                      })}
                  <div ref={chatEndRef} />
                </div>

                {chatError && (
                  <div role="alert" className="px-3.5 py-2 bg-light-error-container text-light-on-error-container font-body text-[12px]">
                    {chatError}
                  </div>
                )}

                <div className="px-3.5 py-2 border-t border-light-outline-variant flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    disabled={standaloneMode && !user}
                    onClick={() => void handleSendGuestMsg("I'm at the front door.")}
                    className="px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface font-label text-label-sm cursor-pointer disabled:opacity-45"
                  >
                    I&apos;m at the door
                  </button>
                  <button
                    type="button"
                    disabled={standaloneMode && !user}
                    onClick={() =>
                      void handleSendGuestMsg(
                        activeSuiteId > 0
                          ? `Could we get extra towels for Suite ${activeSuiteId}?`
                          : 'Could we get help checking in?'
                      )
                    }
                    className="px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface font-label text-label-sm cursor-pointer disabled:opacity-45"
                  >
                    Extra towels
                  </button>
                  <button
                    type="button"
                    disabled={standaloneMode && !user}
                    onClick={() => void handleSendGuestMsg('What is the Wi-Fi password?')}
                    className="px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface font-label text-label-sm cursor-pointer disabled:opacity-45"
                  >
                    Wi-Fi help
                  </button>
                </div>

                <form
                  onSubmit={e => {
                    e.preventDefault();
                    void handleSendGuestMsg(chatInput);
                  }}
                  className="p-3 border-t border-light-outline-variant flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    disabled={standaloneMode && !user}
                    placeholder={
                      standaloneMode && !user ? 'Sign in above to chat...' : 'Message front desk...'
                    }
                    aria-label="Message front desk"
                    className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface disabled:opacity-50"
                  />
                  <button
                    type="submit"
                    disabled={sendingMsg || !chatInput.trim() || (standaloneMode && !user)}
                    className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary disabled:opacity-45 font-label text-label-lg cursor-pointer"
                  >
                    Send
                  </button>
                </form>
              </section>
            </div>
          )}

          {/* Bottom Direct Call Bar */}
          <footer className="px-4 py-3 border-t border-light-outline-variant bg-light-surface-container-low flex items-center justify-between text-body-sm text-light-on-surface-variant">
            <span>
              Desk: <span className="font-mono text-light-on-surface">832.834.0203</span>
            </span>
            <span>
              Security: <span className="font-mono text-light-on-surface">713.446.0395</span>
            </span>
          </footer>
        </div>
      </main>
    </div>
  );
};
