import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { Timestamp } from 'firebase/firestore';
import {
  auth,
  BLUEPRINT_LIMITS,
  clampString,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  sanitizeId,
} from '../lib/firebase';
import { getBuildingForSuite } from '../lib/folioMath';
import { generateDoorPin } from '../lib/doorPin';
import type { BuildingId, InternalTransferRecord, PropertySide, Suite, SuiteStatus, WingId } from '../types';

export interface LiveQrSession {
  sessionId: string;
  guestUid: string;
  suiteId: number;
  channel: 'room_qr' | 'door_qr';
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  status: 'arriving' | 'id_submitted' | 'checked_in' | 'closed';
  idUploaded: boolean;
  deskApproved: boolean;
  doorPin: string;
  unreadByDesk: boolean;
  lastMessagePreview: string;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
}

export interface LiveQrMessage {
  id: string;
  senderUid: string;
  senderRole: 'guest' | 'desk';
  text: string;
  createdAt?: Timestamp | null;
}

interface FirebaseQrContextValue {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  authError: string | null;
  syncError: string | null;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
  liveSessions: LiveQrSession[];
  buildGuestSessionId: (suiteId: number, channel: 'room_qr' | 'door_qr', uid: string) => string;
  submitGuestQrCheckIn: (params: {
    suiteId: number;
    channel: 'room_qr' | 'door_qr';
    guestName: string;
    guestPhone: string;
    idUploaded: boolean;
  }) => Promise<string>;
  sendLiveQrMessage: (params: {
    sessionId: string;
    suiteId: number;
    channel: 'room_qr' | 'door_qr';
    senderRole: 'guest' | 'desk';
    text: string;
    guestName?: string;
    guestPhone?: string;
  }) => Promise<void>;
  approveLiveSession: (params: {
    sessionId: string;
    suiteId: number;
    doorPin: string;
  }) => Promise<void>;
  markLiveSessionRead: (sessionId: string) => Promise<void>;
  closeLiveSession: (sessionId: string) => Promise<void>;
  subscribeToSessionMessages: (
    sessionId: string,
    onData: (messages: LiveQrMessage[]) => void
  ) => () => void;
  syncedRooms: Suite[] | null;
  syncedTransfers: InternalTransferRecord[];
  saveSyncedRooms: (roomsToUpsert: Suite[], removeRoomIds?: number[]) => Promise<void>;
  recordSyncedTransfer: (transfer: InternalTransferRecord) => Promise<void>;
}

const FirebaseQrContext = createContext<FirebaseQrContextValue | null>(null);

const BOOTSTRAPPED_ADMIN_EMAIL = 'roryulloa@gmail.com';

export function formatFirestoreTime(ts?: Timestamp | null): string {
  if (!ts || typeof ts.toDate !== 'function') return 'Just now';
  return ts.toDate().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

export const FirebaseQrProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [liveSessions, setLiveSessions] = useState<LiveQrSession[]>([]);
  const [syncedRooms, setSyncedRooms] = useState<Suite[] | null>(null);
  const [syncedTransfers, setSyncedTransfers] = useState<InternalTransferRecord[]>([]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async currentUser => {
      setUser(currentUser);
      setAuthError(null);
      setSyncError(null);

      if (!currentUser) {
        setIsAdmin(false);
        setLiveSessions([]);
        setSyncedRooms(null);
        setSyncedTransfers([]);
        setAuthReady(true);
        return;
      }

      const emailMatch =
        Boolean(currentUser.emailVerified) &&
        currentUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;

      if (emailMatch) {
        setIsAdmin(true);
        setAuthReady(true);
        return;
      }

      try {
        const adminSnap = await getDoc(doc(db, 'admins', currentUser.uid));
        setIsAdmin(adminSnap.exists());
      } catch {
        setIsAdmin(false);
      } finally {
        setAuthReady(true);
      }
    });

    return unsub;
  }, []);

  // Real-time listener on qrSessions (strictly gated on authReady + verified user)
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid || !user?.emailVerified) {
      setLiveSessions([]);
      return;
    }

    const path = 'qrSessions';
    const q = isAdmin
      ? query(collection(db, path), orderBy('updatedAt', 'desc'), limit(50))
      : query(collection(db, path), where('guestUid', '==', uid), limit(10));

    const unsubscribe = onSnapshot(
      q,
      snapshot => {
        const rows: LiveQrSession[] = snapshot.docs
          .map(d => {
            const data = d.data() as LiveQrSession;
            return { ...data, sessionId: data.sessionId || d.id };
          })
          .sort((a, b) => {
            const ta = typeof a.updatedAt?.toMillis === 'function' ? a.updatedAt.toMillis() : 0;
            const tb = typeof b.updatedAt?.toMillis === 'function' ? b.updatedAt.toMillis() : 0;
            return tb - ta;
          });
        setLiveSessions(rows);
        setSyncError(null);
      },
      err => {
        setSyncError(err.message);
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch {
          // Already logged with full FirestoreErrorInfo context
        }
      }
    );

    return unsubscribe;
  }, [authReady, user?.uid, user?.emailVerified, isAdmin]);

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      setAuthError(msg);
    }
  }, []);

  const signOutUser = useCallback(async () => {
    setAuthError(null);
    await signOut(auth);
  }, []);

  const buildGuestSessionId = useCallback(
    (suiteId: number, channel: 'room_qr' | 'door_qr', uid: string) => {
      const prefix = channel === 'door_qr' || suiteId === 0 ? 'arrival' : `suite-${suiteId}`;
      return sanitizeId(`${prefix}-${uid.slice(0, 12)}`);
    },
    []
  );

  const submitGuestQrCheckIn = useCallback(
    async ({
      suiteId,
      channel,
      guestName,
      guestPhone,
      idUploaded,
    }: {
      suiteId: number;
      channel: 'room_qr' | 'door_qr';
      guestName: string;
      guestPhone: string;
      idUploaded: boolean;
    }): Promise<string> => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with Google first to submit check-in.');
      }

      const safeSuiteId = Math.max(0, Math.min(999, Math.trunc(suiteId)));
      const sessionId = buildGuestSessionId(safeSuiteId, channel, user.uid);
      const sessionRef = doc(db, 'qrSessions', sessionId);
      const safeName = clampString(guestName || user.displayName || 'Guest', BLUEPRINT_LIMITS.MAX_NAME) || 'Guest';
      const safePhone = clampString(guestPhone, BLUEPRINT_LIMITS.MAX_PHONE);
      const safeEmail = clampString(user.email || '', BLUEPRINT_LIMITS.MAX_EMAIL);
      const nextStatus: 'arriving' | 'id_submitted' = idUploaded ? 'id_submitted' : 'arriving';
      const preview = clampString(
        idUploaded
          ? `Self check-in submitted by ${safeName} · photo ID not yet checked`
          : `Arriving guest signed in: ${safeName}`,
        BLUEPRINT_LIMITS.MAX_PREVIEW
      );

      try {
        const localSession = liveSessions.find(s => s.sessionId === sessionId);
        let sessionExists = Boolean(localSession);
        let currentStatus = localSession?.status;

        if (!sessionExists) {
          const existingSnap = await getDoc(sessionRef);
          sessionExists = existingSnap.exists();
          if (sessionExists) {
            currentStatus = (existingSnap.data() as LiveQrSession).status;
          }
        }

        if (currentStatus === 'closed' && !isAdmin) {
          throw new Error('This check-in session has been closed by Front Desk. Please call 832-834-0203.');
        }

        const batch = writeBatch(db);
        const msgId = sanitizeId(`msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
        const msgRef = doc(db, 'qrSessions', sessionId, 'messages', msgId);

        if (!sessionExists) {
          batch.set(sessionRef, {
            sessionId,
            guestUid: user.uid,
            suiteId: safeSuiteId,
            channel,
            guestName: safeName,
            guestPhone: safePhone,
            guestEmail: safeEmail,
            status: nextStatus,
            idUploaded: Boolean(idUploaded),
            deskApproved: false,
            doorPin: '',
            unreadByDesk: true,
            lastMessagePreview: preview,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(sessionRef, {
            guestName: safeName,
            guestPhone: safePhone,
            idUploaded: Boolean(idUploaded),
            status: currentStatus === 'checked_in' && !isAdmin ? 'id_submitted' : nextStatus,
            unreadByDesk: true,
            lastMessagePreview: preview,
            updatedAt: serverTimestamp(),
          });
        }

        batch.set(msgRef, {
          senderUid: user.uid,
          senderRole: 'guest',
          text: clampString(
            idUploaded
              ? `Submitted QR self check-in (${safeName}${safePhone ? ` · ${safePhone}` : ''}). Guest agreed to show photo ID; desk must check it before releasing the Door PIN.`
              : `Signed in via QR flyer (${safeName}${safePhone ? ` · ${safePhone}` : ''}).`,
            BLUEPRINT_LIMITS.MAX_MESSAGE
          ),
          createdAt: serverTimestamp(),
        });

        await batch.commit();
        return sessionId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `qrSessions/${sessionId}`);
      }
    },
    [user, isAdmin, liveSessions, buildGuestSessionId]
  );

  const sendLiveQrMessage = useCallback(
    async ({
      sessionId,
      suiteId,
      channel,
      senderRole,
      text,
      guestName,
      guestPhone,
    }: {
      sessionId: string;
      suiteId: number;
      channel: 'room_qr' | 'door_qr';
      senderRole: 'guest' | 'desk';
      text: string;
      guestName?: string;
      guestPhone?: string;
    }) => {
      if (!user || !user.emailVerified) {
        throw new Error('Please sign in with Google to send live messages.');
      }
      const safeText = clampString(text, BLUEPRINT_LIMITS.MAX_MESSAGE);
      if (!safeText) return;

      const safeSessionId = sanitizeId(sessionId);
      const safeSuiteId = Math.max(0, Math.min(999, Math.trunc(suiteId)));
      const sessionRef = doc(db, 'qrSessions', safeSessionId);
      const msgId = sanitizeId(`msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      const msgRef = doc(db, 'qrSessions', safeSessionId, 'messages', msgId);
      const preview = clampString(safeText, BLUEPRINT_LIMITS.MAX_PREVIEW);

      try {
        const localSession = liveSessions.find(s => s.sessionId === safeSessionId);
        let sessionExists = Boolean(localSession);
        let currentStatus = localSession?.status;

        if (!sessionExists) {
          const snap = await getDoc(sessionRef);
          sessionExists = snap.exists();
          if (sessionExists) {
            currentStatus = (snap.data() as LiveQrSession).status;
          }
        }

        if (currentStatus === 'closed' && senderRole === 'guest') {
          throw new Error('This chat session has been closed by Front Desk. Please call 832-834-0203.');
        }

        const batch = writeBatch(db);

        if (!sessionExists) {
          if (senderRole === 'desk') {
            throw new Error('Guest session does not exist.');
          }
          batch.set(sessionRef, {
            sessionId: safeSessionId,
            guestUid: user.uid,
            suiteId: safeSuiteId,
            channel,
            guestName: clampString(guestName || user.displayName || 'Guest', BLUEPRINT_LIMITS.MAX_NAME) || 'Guest',
            guestPhone: clampString(guestPhone || '', BLUEPRINT_LIMITS.MAX_PHONE),
            guestEmail: clampString(user.email || '', BLUEPRINT_LIMITS.MAX_EMAIL),
            status: 'arriving',
            idUploaded: false,
            deskApproved: false,
            doorPin: '',
            unreadByDesk: true,
            lastMessagePreview: preview,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(sessionRef, {
            unreadByDesk: senderRole === 'guest',
            lastMessagePreview: preview,
            updatedAt: serverTimestamp(),
          });
        }

        batch.set(msgRef, {
          senderUid: user.uid,
          senderRole,
          text: safeText,
          createdAt: serverTimestamp(),
        });

        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `qrSessions/${safeSessionId}/messages/${msgId}`);
      }
    },
    [user, liveSessions]
  );

  const approveLiveSession = useCallback(
    async ({
      sessionId,
      suiteId,
      doorPin,
    }: {
      sessionId: string;
      suiteId: number;
      doorPin: string;
    }) => {
      if (!user || !isAdmin) {
        throw new Error('Front Desk admin sign-in required to approve check-in.');
      }
      const safeSessionId = sanitizeId(sessionId);
      const safeSuiteId = Math.max(1, Math.min(999, Math.trunc(suiteId)));
      const safePin = clampString(doorPin || generateDoorPin(), BLUEPRINT_LIMITS.MAX_PIN);
      const sessionRef = doc(db, 'qrSessions', safeSessionId);
      const msgId = sanitizeId(`msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`);
      const msgRef = doc(db, 'qrSessions', safeSessionId, 'messages', msgId);
      const replyText = `Welcome to OYO #90631! Your check-in for Suite ${safeSuiteId} is approved. Your Door PIN is ${safePin} and Wi-Fi passcode is OYO3101 (Network: OYO_90631_Guest).`;

      try {
        const batch = writeBatch(db);
        batch.update(sessionRef, {
          suiteId: safeSuiteId,
          status: 'checked_in',
          deskApproved: true,
          doorPin: safePin,
          unreadByDesk: false,
          lastMessagePreview: clampString(`Approved Suite ${safeSuiteId} · PIN ${safePin}`, BLUEPRINT_LIMITS.MAX_PREVIEW),
          updatedAt: serverTimestamp(),
        });
        batch.set(msgRef, {
          senderUid: user.uid,
          senderRole: 'desk',
          text: clampString(replyText, BLUEPRINT_LIMITS.MAX_MESSAGE),
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `qrSessions/${safeSessionId}`);
      }
    },
    [user, isAdmin]
  );

  const markLiveSessionRead = useCallback(
    async (sessionId: string) => {
      if (!user || !isAdmin) return;
      const safeSessionId = sanitizeId(sessionId);
      try {
        await updateDoc(doc(db, 'qrSessions', safeSessionId), {
          unreadByDesk: false,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `qrSessions/${safeSessionId}`);
      }
    },
    [user, isAdmin]
  );

  const closeLiveSession = useCallback(
    async (sessionId: string) => {
      if (!user || !isAdmin) return;
      const safeSessionId = sanitizeId(sessionId);
      try {
        await updateDoc(doc(db, 'qrSessions', safeSessionId), {
          status: 'closed',
          unreadByDesk: false,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `qrSessions/${safeSessionId}`);
      }
    },
    [user, isAdmin]
  );

  const subscribeToSessionMessages = useCallback(
    (sessionId: string, onData: (messages: LiveQrMessage[]) => void) => {
      if (!authReady || !user?.uid || !user?.emailVerified || !sessionId) {
        onData([]);
        return () => {};
      }
      const safeSessionId = sanitizeId(sessionId);
      const path = `qrSessions/${safeSessionId}/messages`;
      const q = query(collection(db, 'qrSessions', safeSessionId, 'messages'), orderBy('createdAt', 'asc'), limit(100));

      return onSnapshot(
        q,
        snap => {
          const msgs: LiveQrMessage[] = snap.docs.map(d => {
            const data = d.data() as Omit<LiveQrMessage, 'id'>;
            return { id: d.id, ...data };
          });
          onData(msgs);
        },
        err => {
          setSyncError(err.message);
          try {
            handleFirestoreError(err, OperationType.LIST, path);
          } catch {
            // Logged with full context
          }
        }
      );
    },
    [authReady, user?.uid, user?.emailVerified]
  );

  // Real-time cross-device sync for admin room inventory & internal transfer ledger
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setSyncedRooms(null);
      setSyncedTransfers([]);
      return;
    }

    const roomsQuery = query(collection(db, 'propertyRooms'), limit(200));
    const unsubRooms = onSnapshot(
      roomsQuery,
      snap => {
        if (snap.empty) {
          setSyncedRooms([]);
          return;
        }
        const loaded: Suite[] = snap.docs
          .map(d => {
            const data = d.data() as {
              roomId?: number;
              wing?: WingId;
              side?: PropertySide;
              building?: BuildingId;
              type?: string;
              rate?: number;
              status?: SuiteStatus;
              note?: string;
              guestName?: string;
            };
            const id = Number(data.roomId);
            if (!Number.isInteger(id) || id < 1 || id > 999) return null;
            const wing: WingId =
              data.wing === '1-8' || data.wing === '9-16' || data.wing === '17-32' || data.wing === 'garage'
                ? data.wing
                : id >= 100
                ? 'garage'
                : id <= 8
                ? '1-8'
                : id <= 16
                ? '9-16'
                : '17-32';
            const side: PropertySide = data.side === 'garage' || wing === 'garage' ? 'garage' : 'oyo';
            const building: BuildingId = getBuildingForSuite({
              id,
              wing,
              side,
              building: data.building,
            });
            const status: SuiteStatus =
              data.status === 'clean' ||
              data.status === 'cleaning' ||
              data.status === 'dirty' ||
              data.status === 'occupied' ||
              data.status === 'maint'
                ? data.status
                : 'clean';
            return {
              id,
              wing,
              side,
              building,
              type: typeof data.type === 'string' && data.type ? data.type : 'Standard Room',
              rate: typeof data.rate === 'number' && Number.isFinite(data.rate) ? data.rate : 69,
              status,
              note: typeof data.note === 'string' ? data.note : '',
              guestName: typeof data.guestName === 'string' && data.guestName ? data.guestName : undefined,
            } as Suite;
          })
          .filter((item): item is Suite => item !== null)
          .sort((a, b) => a.id - b.id);
        setSyncedRooms(loaded);
      },
      err => {
        setSyncError(err.message);
        try {
          handleFirestoreError(err, OperationType.LIST, 'propertyRooms');
        } catch {
          // Logged with context
        }
      }
    );

    const transfersQuery = query(
      collection(db, 'internalTransfers'),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const unsubTransfers = onSnapshot(
      transfersQuery,
      snap => {
        const list: InternalTransferRecord[] = snap.docs.map(d => {
          const data = d.data() as {
            transferId?: string;
            guestName?: string;
            fromSuiteId?: number;
            fromSide?: PropertySide;
            toSuiteId?: number;
            toSide?: PropertySide;
            amountTransferred?: number;
            holdTransferred?: boolean;
            reason?: string;
            internalOnly?: boolean;
            actor?: string;
            createdAt?: Timestamp | null;
          };
          return {
            id: data.transferId || d.id,
            guestName: data.guestName || 'Guest',
            fromSuiteId: Number(data.fromSuiteId || 0),
            fromSide: data.fromSide === 'garage' ? 'garage' : 'oyo',
            toSuiteId: Number(data.toSuiteId || 0),
            toSide: data.toSide === 'garage' ? 'garage' : 'oyo',
            amountTransferred: Number(data.amountTransferred || 0),
            holdTransferred: Boolean(data.holdTransferred),
            reason: data.reason || '',
            internalOnly: Boolean(data.internalOnly),
            actor: data.actor || 'Property Manager',
            time: formatFirestoreTime(data.createdAt),
          };
        });
        setSyncedTransfers(list);
      },
      err => {
        setSyncError(err.message);
        try {
          handleFirestoreError(err, OperationType.LIST, 'internalTransfers');
        } catch {
          // Logged with context
        }
      }
    );

    return () => {
      unsubRooms();
      unsubTransfers();
    };
  }, [authReady, user?.uid, isAdmin]);

  const saveSyncedRooms = useCallback(
    async (roomsToUpsert: Suite[], removeRoomIds: number[] = []) => {
      if (!user || !isAdmin) return;
      const ops: Array<{ kind: 'set'; suite: Suite } | { kind: 'delete'; id: number }> = [
        ...roomsToUpsert.map(suite => ({ kind: 'set' as const, suite })),
        ...removeRoomIds.map(id => ({ kind: 'delete' as const, id })),
      ];
      if (ops.length === 0) return;

      const CHUNK_SIZE = 400;
      try {
        for (let i = 0; i < ops.length; i += CHUNK_SIZE) {
          const slice = ops.slice(i, i + CHUNK_SIZE);
          const batch = writeBatch(db);
          for (const op of slice) {
            const docId = sanitizeId(`room-${op.kind === 'set' ? op.suite.id : op.id}`);
            const ref = doc(db, 'propertyRooms', docId);
            if (op.kind === 'delete') {
              batch.delete(ref);
            } else {
              const s = op.suite;
              const safeId = Math.max(1, Math.min(999, Math.trunc(s.id)));
              const side: PropertySide = s.side === 'garage' || s.wing === 'garage' ? 'garage' : 'oyo';
              const building: BuildingId = getBuildingForSuite({ ...s, id: safeId, side });
              batch.set(ref, {
                roomId: safeId,
                wing: s.wing,
                side,
                building,
                type: clampString(s.type || 'Standard Room', BLUEPRINT_LIMITS.MAX_ROOM_TYPE) || 'Standard Room',
                rate: Math.max(0, Math.min(5000, Number(s.rate) || 0)),
                status: s.status,
                note: clampString(s.note || '', BLUEPRINT_LIMITS.MAX_PREVIEW),
                guestName: clampString(s.guestName || '', BLUEPRINT_LIMITS.MAX_NAME),
                updatedAt: serverTimestamp(),
              });
            }
          }
          await batch.commit();
        }
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Unable to sync room list.');
        try {
          handleFirestoreError(err, OperationType.WRITE, 'propertyRooms');
        } catch {
          // Logged with context
        }
      }
    },
    [user, isAdmin]
  );

  const recordSyncedTransfer = useCallback(
    async (transfer: InternalTransferRecord) => {
      if (!user || !isAdmin) return;
      const safeId = sanitizeId(transfer.id);
      const path = `internalTransfers/${safeId}`;
      try {
        await setDoc(doc(db, 'internalTransfers', safeId), {
          transferId: safeId,
          guestName: clampString(transfer.guestName || 'Guest', BLUEPRINT_LIMITS.MAX_NAME) || 'Guest',
          fromSuiteId: Math.max(1, Math.min(999, Math.trunc(transfer.fromSuiteId))),
          fromSide: transfer.fromSide,
          toSuiteId: Math.max(1, Math.min(999, Math.trunc(transfer.toSuiteId))),
          toSide: transfer.toSide,
          amountTransferred: Math.max(0, Math.min(50000, Number(transfer.amountTransferred) || 0)),
          holdTransferred: Boolean(transfer.holdTransferred),
          reason: clampString(transfer.reason || '', BLUEPRINT_LIMITS.MAX_REASON),
          internalOnly: Boolean(transfer.internalOnly),
          actor: clampString(transfer.actor || 'Property Manager', BLUEPRINT_LIMITS.MAX_NAME) || 'Property Manager',
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        setSyncError(err instanceof Error ? err.message : 'Unable to sync transfer record.');
        try {
          handleFirestoreError(err, OperationType.CREATE, path);
        } catch {
          // Logged with context
        }
      }
    },
    [user, isAdmin]
  );

  return (
    <FirebaseQrContext.Provider
      value={{
        user,
        authReady,
        isAdmin,
        authError,
        syncError,
        signInWithGoogle,
        signOutUser,
        liveSessions,
        buildGuestSessionId,
        submitGuestQrCheckIn,
        sendLiveQrMessage,
        approveLiveSession,
        markLiveSessionRead,
        closeLiveSession,
        subscribeToSessionMessages,
        syncedRooms,
        syncedTransfers,
        saveSyncedRooms,
        recordSyncedTransfer,
      }}
    >
      {children}
    </FirebaseQrContext.Provider>
  );
};

export function useFirebaseQr() {
  const ctx = useContext(FirebaseQrContext);
  if (!ctx) throw new Error('useFirebaseQr must be used inside FirebaseQrProvider');
  return ctx;
}
