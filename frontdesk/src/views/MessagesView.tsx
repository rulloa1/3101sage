import React, { useEffect, useState } from 'react';
import { AppIcon } from '../components/AppIcon';
import { MobileNavButton } from '../components/MobileNavButton';
import { downloadQrPng, getQrDiagnostics, QrCodeSvg } from '../components/QrCodeSvg';
import { QrFlyerModal } from '../components/QrFlyerModal';
import {
  formatFirestoreTime,
  type LiveQrMessage,
  useFirebaseQr,
} from '../context/FirebaseQrContext';
import { useProperty } from '../context/PropertyContext';
import { PROPERTY_MEDIA } from '../data/propertyMedia';
import {
  buildSuiteQrUrl,
  getDefaultQrBaseUrl,
  getStoredQrBaseUrl,
  isDevPreviewUrl,
  saveQrBaseUrl,
} from '../lib/qrLinks';
import { generateDoorPin } from '../lib/doorPin';

export const MessagesView: React.FC<{ onOpenMobileNav: () => void }> = ({ onOpenMobileNav }) => {
  const {
    suites,
    threads,
    sendMessage,
    markThreadRead,
    navigate,
    openCheckInWithPrefill,
    setKeycardDraft,
    completeGuestCheckIn,
  } = useProperty();

  const {
    user,
    isAdmin,
    signInWithGoogle,
    liveSessions,
    sendLiveQrMessage,
    approveLiveSession,
    markLiveSessionRead,
    closeLiveSession,
    subscribeToSessionMessages,
  } = useFirebaseQr();

  const [selectedLiveSessionId, setSelectedLiveSessionId] = useState<string | null>(null);
  const [liveMessages, setLiveMessages] = useState<LiveQrMessage[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>(threads[0]?.id || 'door-1');
  const [composeText, setComposeText] = useState<string>('');
  const [sending, setSending] = useState(false);
  const [afterHoursActive, setAfterHoursActive] = useState<boolean>(true);
  const [qrTarget, setQrTarget] = useState<string>('9');
  const [qrBaseUrl, setQrBaseUrl] = useState<string>(() => getStoredQrBaseUrl());
  const [qrFeedback, setQrFeedback] = useState<string>('');
  const [flyerModalOpen, setFlyerModalOpen] = useState<boolean>(false);
  const [flyerModalMode, setFlyerModalMode] = useState<'single' | 'batch'>('single');
  const [flyerSuiteTarget, setFlyerSuiteTarget] = useState<number | 'arrival'>(9);
  const [approveSuiteInput, setApproveSuiteInput] = useState<number>(0);
  const [approvePinInput, setApprovePinInput] = useState<string>('');
  const [deskIdChecked, setDeskIdChecked] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const activeLiveSession = selectedLiveSessionId
    ? liveSessions.find(s => s.sessionId === selectedLiveSessionId) ?? null
    : null;

  const currentLocalThread = threads.find(t => t.id === activeThreadId) || threads[0];

  // Auto-select first unread live session if none selected yet and a live guest checks in
  useEffect(() => {
    if (!selectedLiveSessionId && liveSessions.some(s => s.unreadByDesk)) {
      const firstUnread = liveSessions.find(s => s.unreadByDesk);
      if (firstUnread) {
        setSelectedLiveSessionId(firstUnread.sessionId);
      }
    }
  }, [liveSessions, selectedLiveSessionId]);

  // Subscribe to real-time messages only when the parent live session document exists
  useEffect(() => {
    if (!activeLiveSession) {
      setLiveMessages([]);
      return;
    }
    const unsub = subscribeToSessionMessages(activeLiveSession.sessionId, setLiveMessages);
    return unsub;
  }, [activeLiveSession?.sessionId, subscribeToSessionMessages]);

  // Sync approval suite & PIN defaults whenever live session changes
  useEffect(() => {
    if (!activeLiveSession) return;
    // Front-door arrivals (suite 0) must have a suite picked by the desk; never default to one.
    setApproveSuiteInput(activeLiveSession.suiteId > 0 ? activeLiveSession.suiteId : 0);
    // Fresh random PIN for every stay unless this session already has one.
    setApprovePinInput(activeLiveSession.doorPin || generateDoorPin());
  }, [activeLiveSession?.sessionId, activeLiveSession?.suiteId, activeLiveSession?.doorPin]);

  // The desk must confirm it checked the guest's photo ID for each session before releasing a PIN.
  useEffect(() => {
    setDeskIdChecked(Boolean(activeLiveSession?.deskApproved));
  }, [activeLiveSession?.sessionId, activeLiveSession?.deskApproved]);

  const canApprove = approveSuiteInput > 0 && deskIdChecked && approvePinInput.trim().length > 0;

  const parsedTarget: number | 'arrival' = qrTarget === 'arrival' ? 'arrival' : Number(qrTarget);
  const qrUrl = buildSuiteQrUrl(parsedTarget, qrBaseUrl);
  const arrivalUrl = buildSuiteQrUrl('arrival', qrBaseUrl);
  const qrDiag = getQrDiagnostics(qrUrl);
  const selectedSuiteObj = typeof parsedTarget === 'number' ? suites.find(s => s.id === parsedTarget) : undefined;

  const handleSelectLocalThread = (id: string) => {
    setSelectedLiveSessionId(null);
    setActiveThreadId(id);
    markThreadRead(id);
    setActionError(null);
  };

  const handleSelectLiveSession = (sessionId: string) => {
    setSelectedLiveSessionId(sessionId);
    setActionError(null);
    const sess = liveSessions.find(s => s.sessionId === sessionId);
    if (sess?.unreadByDesk && isAdmin) {
      void markLiveSessionRead(sessionId);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = composeText.trim();
    if (!text || sending) return;
    setActionError(null);

    if (activeLiveSession) {
      setSending(true);
      try {
        await sendLiveQrMessage({
          sessionId: activeLiveSession.sessionId,
          suiteId: activeLiveSession.suiteId,
          channel: activeLiveSession.channel,
          senderRole: isAdmin ? 'desk' : 'guest',
          text,
        });
        setComposeText('');
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Failed to send live message.');
      } finally {
        setSending(false);
      }
      return;
    }

    if (currentLocalThread) {
      sendMessage(currentLocalThread.id, 'desk', text);
      setComposeText('');
    }
  };

  const handleQuickReply = async (text: string) => {
    setActionError(null);
    if (activeLiveSession) {
      try {
        await sendLiveQrMessage({
          sessionId: activeLiveSession.sessionId,
          suiteId: activeLiveSession.suiteId,
          channel: activeLiveSession.channel,
          senderRole: isAdmin ? 'desk' : 'guest',
          text,
        });
      } catch (err) {
        setActionError(err instanceof Error ? err.message : 'Failed to send reply.');
      }
      return;
    }
    if (currentLocalThread) {
      sendMessage(currentLocalThread.id, 'desk', text);
    }
  };

  const handleApproveLiveSession = async () => {
    if (!activeLiveSession || !isAdmin) return;
    setActionError(null);
    if (approveSuiteInput <= 0) {
      setActionError('Pick a suite before approving.');
      return;
    }
    if (!deskIdChecked) {
      setActionError("Check the guest's photo ID in person, then tick the box before sending a PIN.");
      return;
    }
    try {
      await approveLiveSession({
        sessionId: activeLiveSession.sessionId,
        suiteId: approveSuiteInput,
        doorPin: approvePinInput,
      });
      completeGuestCheckIn({
        suiteId: approveSuiteInput,
        guestName: activeLiveSession.guestName,
        nights: 1,
        paymentMethod: 'OYO QR Self Check-In',
        holdCollected: true,
      });
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Unable to approve session.');
    }
  };

  const handleCopyQr = async (urlToCopy: string) => {
    try {
      await navigator.clipboard?.writeText(urlToCopy);
    } catch {
      // Clipboard may be restricted in sandboxed preview
    }
    setQrFeedback(`Copied ${urlToCopy}`);
  };

  const handleDownloadQrPng = async (urlToExport: string, target: number | 'arrival') => {
    const filename =
      target === 'arrival' ? 'oyo-90631-front-door-qr.png' : `oyo-90631-suite-${target}-qr.png`;
    await downloadQrPng(urlToExport, filename, 1024);
    setQrFeedback(`Downloaded 1024px scannable PNG (${filename})`);
  };

  const handleBaseUrlChange = (next: string) => {
    setQrBaseUrl(next);
    saveQrBaseUrl(next);
  };

  const openSingleFlyer = (target: number | 'arrival') => {
    setFlyerSuiteTarget(target);
    setFlyerModalMode('single');
    setFlyerModalOpen(true);
  };

  const openBatchFlyers = () => {
    setFlyerModalMode('batch');
    setFlyerModalOpen(true);
  };

  const openGuestPreviewForTarget = () => {
    setKeycardDraft(prev => ({
      ...prev,
      suiteId: parsedTarget === 'arrival' ? 0 : parsedTarget,
    }));
    navigate('guest-portal');
  };

  return (
    <div className="flex-1 min-w-0 flex flex-col">
      {/* Top Command Header */}
      <header className="sticky top-0 z-20 bg-light-surface/90 backdrop-blur-sm border-b border-light-outline-variant px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="font-headline text-headline-lg text-light-on-surface">Messages &amp; QR Hub</h1>
              <span
                role="status"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container"
              >
                <span className="inline-block w-1.5 h-1.5 rounded-full bg-light-secondary" />
                <span className="font-label text-label-sm whitespace-nowrap">
                  {user && isAdmin
                    ? `Live Firestore Sync · ${liveSessions.length} QR sessions`
                    : 'Scannable Room QR & 2-Way Chat'}
                </span>
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Real-time guest QR sign-in, 2-way front desk chat, and printable 32-suite QR flyers
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={openBatchFlyers}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-lg cursor-pointer whitespace-nowrap"
          >
            <AppIcon name="print" size={17} className="text-light-primary" duotone />
            <span>Batch Print 32 Flyers</span>
          </button>

          <button
            type="button"
            aria-pressed={afterHoursActive}
            onClick={() => setAfterHoursActive(prev => !prev)}
            className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded border transition-colors duration-state-change cursor-pointer whitespace-nowrap shrink-0 ${
              afterHoursActive
                ? 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant hover:bg-light-surface-container-low'
                : 'bg-light-surface-container text-light-on-surface-variant border-light-outline-variant'
            }`}
          >
            <AppIcon name="nights_stay" size={17} className="text-light-primary" duotone />
            <span className="font-label text-label-lg">
              {afterHoursActive ? 'After-Hours Active' : 'Daytime Mode'}
            </span>
          </button>

          <button
            type="button"
            onClick={() =>
              openCheckInWithPrefill({
                suiteId: typeof parsedTarget === 'number' ? parsedTarget : 9,
              })
            }
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change shadow-sm cursor-pointer whitespace-nowrap shrink-0"
          >
            <AppIcon name="qr_code_scanner" size={17} />
            <span className="font-label text-label-lg">Open Check-In</span>
          </button>
        </div>
      </header>

      {/* Main 3-Column Operations Grid */}
      <main id="main-content" tabIndex={-1} className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start print:hidden focus:outline-none">
        {/* Column 1: Live Firestore QR Sessions + Desk Threads */}
        <section
          aria-label="Guest conversations"
          className="lg:col-span-3 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm overflow-hidden flex flex-col"
        >
          {/* Live Cloud Sync Auth Strip */}
          <div className="p-3 bg-light-surface-container-low border-b border-light-outline-variant flex flex-col gap-2">
            {!user ? (
              <>
                <p className="font-body text-[12px] text-light-on-surface-variant">
                  Sign in as Front Desk to receive live check-ins &amp; chats scanned from guest phones.
                </p>
                <button
                  type="button"
                  onClick={() => void signInWithGoogle()}
                  className="w-full py-2 px-3 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <AppIcon name="cloud_sync" size={16} />
                  <span>Connect Front Desk Sync</span>
                </button>
              </>
            ) : (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="font-label text-label-sm text-light-secondary">
                    {isAdmin ? 'Live Desk Sync Connected' : 'Signed In (Guest Role)'}
                  </p>
                  <p className="font-mono text-[11px] text-light-on-surface-variant truncate">{user.email}</p>
                </div>
                <span className="w-2 h-2 rounded-full bg-light-secondary shrink-0" />
              </div>
            )}
          </div>

          {/* Live Guest QR Sessions from Firestore */}
          {liveSessions.length > 0 && (
            <div className="border-b border-light-outline-variant">
              <header className="px-3.5 py-2 bg-light-surface-variant/60 flex items-center justify-between">
                <span className="font-label text-label-sm uppercase text-light-primary">Live QR Scans</span>
                <span className="font-mono text-[11px] text-light-primary tabular-nums">
                  {liveSessions.length} LIVE
                </span>
              </header>
              <div className="divide-y divide-light-outline-variant">
                {liveSessions.map(sess => {
                  const active = selectedLiveSessionId === sess.sessionId;
                  const suiteLabel = sess.suiteId > 0 ? `Suite ${sess.suiteId}` : 'Front Door';
                  return (
                    <button
                      key={sess.sessionId}
                      type="button"
                      onClick={() => handleSelectLiveSession(sess.sessionId)}
                      className={`w-full text-left p-3.5 flex flex-col gap-1 transition-colors cursor-pointer ${
                        active ? 'bg-light-surface-container-low' : 'hover:bg-light-surface-container-low'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 w-full">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full font-label text-[11px] whitespace-nowrap ${
                            sess.deskApproved
                              ? 'bg-light-secondary-container text-light-on-secondary-container'
                              : 'bg-light-primary text-light-on-primary'
                          }`}
                        >
                          {sess.deskApproved ? 'Checked In' : sess.idUploaded ? 'ID to check' : 'Live QR'}
                        </span>
                        {sess.unreadByDesk && (
                          <span className="font-mono text-label-sm text-light-primary font-semibold">NEW</span>
                        )}
                      </div>
                      <span className="font-label text-label-lg text-light-on-surface truncate w-full">
                        {suiteLabel} · {sess.guestName}
                      </span>
                      <p className="font-body text-body-sm text-light-on-surface-variant truncate w-full">
                        {sess.lastMessagePreview}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <header className="p-3.5 border-b border-light-outline-variant flex items-center justify-between">
            <h2 className="font-headline text-title-sm text-light-on-surface">Shift threads</h2>
            <span className="font-mono text-mono-sm text-light-primary tabular-nums">{threads.length} OPEN</span>
          </header>
          <div className="divide-y divide-light-outline-variant">
            {threads.map(t => {
              const active = !activeLiveSession && t.id === currentLocalThread?.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => handleSelectLocalThread(t.id)}
                  className={`w-full text-left p-3.5 flex flex-col gap-1 transition-colors duration-state-change cursor-pointer ${
                    active ? 'bg-light-surface-container-low' : 'hover:bg-light-surface-container-low'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full ${t.tagClass} font-label text-label-sm whitespace-nowrap`}
                    >
                      {t.tag}
                    </span>
                    {t.unread && (
                      <span className="font-mono text-label-sm text-light-primary font-semibold">NEW</span>
                    )}
                  </div>
                  <span className="font-label text-label-lg text-light-on-surface truncate w-full">{t.title}</span>
                  <p className="font-body text-body-sm text-light-on-surface-variant truncate w-full">{t.preview}</p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Column 2: 2-Way Chat Workspace */}
        <section
          aria-label="2-way communication"
          className="lg:col-span-5 bg-light-surface-container-lowest border border-light-outline-variant rounded-md shadow-sm flex flex-col overflow-hidden"
        >
          {activeLiveSession ? (
            <>
              <header className="p-4 border-b border-light-outline-variant flex flex-col gap-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-headline text-headline-md text-light-on-surface truncate">
                      {activeLiveSession.suiteId > 0 ? `Suite ${activeLiveSession.suiteId}` : 'Front Door Arrival'} ·{' '}
                      {activeLiveSession.guestName}
                    </h2>
                    <p className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                      {activeLiveSession.guestPhone || 'No phone'} · {activeLiveSession.guestEmail}
                    </p>
                  </div>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap shrink-0">
                    Live Firestore
                  </span>
                </div>

                {/* Admin Check-In Approval & PIN Release Bar */}
                {isAdmin && (
                  <div className="p-3 rounded bg-light-surface-container-low border border-light-outline-variant flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 flex-wrap">
                      <label htmlFor="approve-suite-select" className="font-label text-label-sm text-light-on-surface-variant">
                        Suite
                      </label>
                      <select
                        id="approve-suite-select"
                        value={approveSuiteInput}
                        onChange={e => {
                          const sId = Number(e.target.value);
                          setApproveSuiteInput(sId);
                        }}
                        className="rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface px-2 py-1 text-body-sm font-mono"
                      >
                        <option value={0} disabled>
                          Pick suite
                        </option>
                        {suites.map(s => (
                          <option key={s.id} value={s.id}>
                            #{s.id} ({s.status})
                          </option>
                        ))}
                      </select>
                      <label htmlFor="approve-pin-input" className="font-label text-label-sm text-light-on-surface-variant">
                        PIN
                      </label>
                      <input
                        id="approve-pin-input"
                        type="text"
                        value={approvePinInput}
                        onChange={e => setApprovePinInput(e.target.value)}
                        className="w-20 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface px-2 py-1 text-body-sm font-mono"
                      />
                      <label className="flex items-center gap-1.5 font-label text-label-sm text-light-on-surface cursor-pointer">
                        <input
                          type="checkbox"
                          checked={deskIdChecked}
                          onChange={e => setDeskIdChecked(e.target.checked)}
                        />
                        I checked the guest's photo ID
                      </label>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void handleApproveLiveSession()}
                        disabled={!canApprove}
                        className="px-3 py-1.5 rounded bg-light-secondary text-light-on-secondary hover:opacity-90 font-label text-label-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {activeLiveSession.deskApproved ? 'Re-send PIN' : 'Approve & Send PIN'}
                      </button>
                      {activeLiveSession.status !== 'closed' && (
                        <button
                          type="button"
                          onClick={() => void closeLiveSession(activeLiveSession.sessionId)}
                          className="px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface-variant hover:text-light-on-surface font-label text-label-sm cursor-pointer"
                        >
                          Close
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </header>

              <div className="p-4 bg-light-surface-container-low flex flex-col gap-3 min-h-[320px] max-h-[420px] overflow-y-auto">
                {liveMessages.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant text-center py-8">
                    Waiting for guest messages on this live QR session...
                  </p>
                ) : (
                  liveMessages.map(m => {
                    const isDesk = m.senderRole === 'desk';
                    return (
                      <div key={m.id} className={`flex flex-col ${isDesk ? 'items-end' : 'items-start'} gap-1`}>
                        <div
                          className={`max-w-[85%] px-3.5 py-2.5 rounded-md ${
                            isDesk
                              ? 'bg-light-primary text-light-on-primary'
                              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
                          }`}
                        >
                          <p className="font-body text-body-sm">{m.text}</p>
                        </div>
                        <span className="font-mono text-mono-sm text-light-outline">
                          {isDesk ? 'Front Desk' : activeLiveSession.guestName} · {formatFirestoreTime(m.createdAt)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            currentLocalThread && (
              <>
                <header className="p-4 border-b border-light-outline-variant flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="font-headline text-headline-md text-light-on-surface truncate">
                      {currentLocalThread.title}
                    </h2>
                    <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                      {currentLocalThread.subtitle}
                    </p>
                  </div>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full ${currentLocalThread.tagClass} font-label text-label-sm whitespace-nowrap shrink-0`}
                  >
                    {currentLocalThread.tag}
                  </span>
                </header>

                <div className="p-4 bg-light-surface-container-low flex flex-col gap-3 min-h-[340px] max-h-[420px] overflow-y-auto">
                  {currentLocalThread.messages.map((m, idx) => {
                    const isDesk = m.from === 'desk';
                    return (
                      <div key={idx} className={`flex flex-col ${isDesk ? 'items-end' : 'items-start'} gap-1`}>
                        <div
                          className={`max-w-[85%] px-3.5 py-2.5 rounded-md ${
                            isDesk
                              ? 'bg-light-primary text-light-on-primary'
                              : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface'
                          }`}
                        >
                          <p className="font-body text-body-sm">{m.text}</p>
                        </div>
                        <span className="font-mono text-mono-sm text-light-outline">
                          {isDesk ? 'Front Desk' : 'Guest'} · {m.time}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </>
            )
          )}

          {actionError && (
            <div role="alert" className="px-4 py-2 bg-light-error-container text-light-on-error-container font-body text-body-sm">
              {actionError}
            </div>
          )}

          {/* Quick Reply Chips */}
          <div className="px-4 py-2.5 border-t border-light-outline-variant bg-light-surface-container-lowest flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleQuickReply('Security is at the front door now.')}
              className="px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high font-label text-label-sm cursor-pointer"
            >
              Security coming
            </button>
            <button
              type="button"
              onClick={() =>
                void handleQuickReply(
                  `Your OYO #90631 check-in link is ready: ${qrUrl}`
                )
              }
              className="px-2.5 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container hover:opacity-90 font-label text-label-sm cursor-pointer"
            >
              Send {parsedTarget === 'arrival' ? 'Door' : `Suite ${parsedTarget}`} QR Link
            </button>
            <button
              type="button"
              onClick={() => void handleQuickReply('Extra towels are on the way from housekeeping.')}
              className="px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface hover:bg-light-surface-container-high font-label text-label-sm cursor-pointer"
            >
              Towels on the way
            </button>
          </div>

          {/* Compose Bar */}
          <form onSubmit={e => void handleSend(e)} className="p-3.5 border-t border-light-outline-variant flex items-center gap-2">
            <input
              type="text"
              value={composeText}
              onChange={e => setComposeText(e.target.value)}
              placeholder={
                activeLiveSession
                  ? `Reply live to ${activeLiveSession.guestName}...`
                  : 'Reply to guest or door arrival...'
              }
              aria-label="Message reply"
              className="flex-1 rounded border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-sm text-light-on-surface focus:border-light-primary focus:ring-1 focus:ring-light-primary"
            />
            <button
              type="submit"
              disabled={sending || !composeText.trim()}
              className="px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-50 font-label text-label-lg cursor-pointer"
            >
              {sending ? '...' : 'Send'}
            </button>
          </form>
        </section>

        {/* Column 3: Real Scannable QR Code Generator & Printable Flyer Studio */}
        <aside className="lg:col-span-4 flex flex-col gap-5">
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md p-5 shadow-sm flex flex-col gap-4">
            <header className="flex items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
              <div>
                <h2 className="font-headline text-headline-md text-light-on-surface">Room QR Flyer Maker</h2>
                <p className="font-body text-body-sm text-light-on-surface-variant">
                  Real scannable QR codes for all {suites.length} suites
                </p>
              </div>
              <select
                aria-label="Select suite or front door for QR code"
                value={qrTarget}
                onChange={e => {
                  setQrTarget(e.target.value);
                  setQrFeedback('');
                }}
                className="rounded border border-light-outline-variant bg-light-surface-container-lowest px-2.5 py-1.5 text-body-sm font-mono text-light-on-surface"
              >
                <option value="arrival">Front Door (/arrival)</option>
                {suites.map(s => (
                  <option key={s.id} value={String(s.id)}>
                    Suite {s.id} ({s.status})
                  </option>
                ))}
              </select>
            </header>

            {/* Base URL Configurator */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="qr-base-url" className="font-label text-label-sm uppercase text-light-outline">
                  QR Destination Base URL
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleBaseUrlChange(getDefaultQrBaseUrl())}
                    className="font-mono text-[11px] text-light-primary hover:underline cursor-pointer"
                  >
                    Live App
                  </button>
                  <span className="text-light-outline">·</span>
                  <button
                    type="button"
                    onClick={() => handleBaseUrlChange('https://oyo.theroyeffect.com')}
                    className="font-mono text-[11px] text-light-on-surface-variant hover:text-light-primary hover:underline cursor-pointer"
                  >
                    Custom Domain
                  </button>
                </div>
              </div>
              <input
                id="qr-base-url"
                type="url"
                value={qrBaseUrl}
                onChange={e => handleBaseUrlChange(e.target.value)}
                placeholder="https://..."
                className="w-full rounded border border-light-outline-variant bg-light-surface-container-low px-2.5 py-1.5 font-mono text-[12px] text-light-on-surface focus:border-light-primary focus:bg-light-surface-container-lowest"
              />
              {isDevPreviewUrl(qrUrl) && (
                <p className="font-body text-[11px] text-status-cleaning leading-snug">
                  Dev preview URL active. Paste your Shared App URL or custom domain above before printing permanent room flyers.
                </p>
              )}
            </div>

            {/* Live Scannable QR Preview Card */}
            <div className="p-4 rounded-md bg-light-surface-container-low border border-light-outline-variant flex items-center gap-4">
              <div className="w-32 h-32 shrink-0 bg-white p-1.5 rounded border border-light-outline-variant flex items-center justify-center shadow-xs">
                <QrCodeSvg
                  value={qrUrl}
                  label={parsedTarget === 'arrival' ? 'Front Door Arrival QR' : `Suite ${parsedTarget} QR Code`}
                />
              </div>
              <div className="min-w-0 flex flex-col gap-1">
                <p className="font-headline text-title-sm text-light-on-surface">
                  {parsedTarget === 'arrival'
                    ? 'After-Hours Front Door'
                    : `Suite ${parsedTarget} · ${selectedSuiteObj?.type || 'Guest Suite'}`}
                </p>
                <p className="font-mono text-[11px] text-light-primary break-all">{qrUrl}</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  <AppIcon
                    name={qrDiag.validUrl && qrDiag.moduleCount > 0 ? 'check_circle' : 'warning'}
                    size={13}
                    className={qrDiag.validUrl ? 'text-light-secondary' : 'text-status-cleaning'}
                  />
                  <span className="font-mono text-[10px] text-light-on-surface-variant">
                    {qrDiag.validUrl && qrDiag.moduleCount > 0
                      ? `ISO QR v${qrDiag.version} · ${qrDiag.moduleCount}×${qrDiag.moduleCount} · Scannable`
                      : 'Enter a valid https:// URL'}
                  </span>
                </div>
                <p className="font-body text-label-sm text-light-on-surface-variant">
                  Point any phone camera at this code to open self check-in &amp; live desk chat.
                </p>
              </div>
            </div>

            {/* Action Grid */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => void handleCopyQr(qrUrl)}
                className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <AppIcon name="content_copy" size={15} />
                Copy Link
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadQrPng(qrUrl, parsedTarget)}
                className="px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container-low font-label text-label-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <AppIcon name="download" size={15} />
                Download PNG
              </button>
              <button
                type="button"
                onClick={() => openSingleFlyer(parsedTarget)}
                className="px-3 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <AppIcon name="print" size={15} />
                Print Flyer
              </button>
              <button
                type="button"
                onClick={openBatchFlyers}
                className="px-3 py-2 rounded bg-light-secondary text-light-on-secondary hover:opacity-90 font-label text-label-sm cursor-pointer inline-flex items-center justify-center gap-1.5"
              >
                <AppIcon name="grid_view" size={15} />
                All {suites.length} Flyers
              </button>
            </div>

            <button
              type="button"
              onClick={openGuestPreviewForTarget}
              className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-light-primary hover:bg-light-surface-container font-label text-label-sm cursor-pointer flex items-center justify-center gap-1.5"
            >
              <AppIcon name="smartphone" size={16} duotone />
              Preview Guest Portal ({parsedTarget === 'arrival' ? 'Front Door' : `Suite ${parsedTarget}`})
            </button>

            {qrFeedback && (
              <p role="status" aria-live="polite" className="font-body text-body-sm text-light-secondary text-center">
                {qrFeedback}
              </p>
            )}
          </section>

          {/* After-Hours Arrival Front Door Sheet */}
          <section className="bg-light-surface-container-lowest border border-light-outline-variant rounded-md overflow-hidden shadow-sm flex flex-col">
            <header className="relative p-4 bg-[#18181B] flex items-center justify-between gap-2 overflow-hidden">
              <img
                src={PROPERTY_MEDIA.courtyardPoolDusk}
                alt="Evening hotel courtyard entrance"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#121316]/90 via-[#121316]/65 to-[#121316]/45" />
              <div className="relative z-10 min-w-0">
                <h2 className="font-headline text-title-sm text-white">After-hours front door QR</h2>
                <p className="font-mono text-[11px] text-white/80 truncate">{arrivalUrl}</p>
              </div>
              <span
                className={`relative z-10 inline-flex items-center px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                  afterHoursActive
                    ? 'bg-[#DFF5E8] text-[#0D562B]'
                    : 'bg-white/20 text-white'
                }`}
              >
                {afterHoursActive ? 'Live' : 'Standby'}
              </span>
            </header>

            <div className="p-5 flex flex-col gap-3.5">
              <div className="p-4 rounded border border-light-outline-variant bg-light-surface-container-low flex items-center gap-4">
                <div className="w-24 h-24 bg-white p-1.5 rounded border border-light-outline-variant shrink-0">
                  <QrCodeSvg value={arrivalUrl} label="After-hours lobby arrival QR" />
                </div>
                <div className="min-w-0 flex flex-col gap-2">
                  <p className="font-body text-body-sm text-light-on-surface-variant">
                    Post on the lobby entry glass for late arrivals to check in &amp; alert security.
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openSingleFlyer('arrival')}
                      className="px-2.5 py-1 rounded bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
                    >
                      Print Door Sheet
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadQrPng(arrivalUrl, 'arrival')}
                      className="px-2.5 py-1 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-sm cursor-pointer"
                    >
                      PNG
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-body-sm text-light-on-surface-variant">
                <span>
                  Desk: <span className="font-mono text-light-on-surface">832.834.0203</span>
                </span>
                <span>
                  Security: <span className="font-mono text-light-on-surface">713.446.0395</span>
                </span>
              </div>
            </div>
          </section>
        </aside>
      </main>

      <QrFlyerModal
        open={flyerModalOpen}
        mode={flyerModalMode}
        suiteId={flyerSuiteTarget}
        suites={suites}
        baseUrl={qrBaseUrl}
        onClose={() => setFlyerModalOpen(false)}
      />
    </div>
  );
};
