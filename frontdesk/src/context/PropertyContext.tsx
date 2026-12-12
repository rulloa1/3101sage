import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  calcFolio,
  getBuildingForSuite,
  getBuildingForWing,
  getSuiteSide,
  getWingForRoomId,
} from '../lib/folioMath';
import type {
  AuditEvent,
  BuildingId,
  CheckInPrefill,
  Folio,
  FolioLineItem,
  HousekeepingTask,
  InternalTransferRecord,
  KeycardSlipDraft,
  MaintTicket,
  MessageThread,
  NavRoute,
  PropertySide,
  Reservation,
  Suite,
  SuiteStatus,
  WingId,
} from '../types';
import { useFirebaseQr } from './FirebaseQrContext';
import { generateDoorPin } from '../lib/doorPin';

const LOCAL_ROOMS_KEY = 'oyo_90631_synced_rooms_v1';
const LOCAL_TRANSFERS_KEY = 'oyo_90631_internal_transfers_v1';

const RATE_BY_TYPE: Record<string, number> = {
  'Standard Room': 69,
  'Studio Queen Suite': 69,
  '1BR Queen Suite': 79,
  'Accessible Queen Suite': 79,
  '2-Queen Suite': 89,
  '2BR 2-Queen Suite': 94,
};

const INITIAL_SUITES: Suite[] = [
  { id: 1, wing: '1-8', building: 'south', type: '1BR Queen Suite', rate: 79, status: 'occupied', note: '' },
  { id: 2, wing: '1-8', building: 'south', type: 'Studio Queen Suite', rate: 69, status: 'maint', note: 'DND · Guest privacy' },
  { id: 3, wing: '1-8', building: 'south', type: '2-Queen Suite', rate: 89, status: 'occupied', note: '' },
  { id: 4, wing: '1-8', building: 'south', type: '1BR Queen Suite', rate: 79, status: 'dirty', note: 'Late checkout 1 PM' },
  { id: 5, wing: '1-8', building: 'south', type: 'Accessible Queen Suite', rate: 79, status: 'clean', note: '' },
  { id: 6, wing: '1-8', building: 'south', type: '2BR 2-Queen Suite', rate: 94, status: 'occupied', note: '' },
  { id: 7, wing: '1-8', building: 'south', type: '1BR Queen Suite', rate: 79, status: 'maint', note: 'AC leak reported' },
  { id: 8, wing: '1-8', building: 'south', type: '1BR Queen Suite', rate: 79, status: 'clean', note: '' },
  { id: 9, wing: '9-16', building: 'south', type: '1BR Queen Suite', rate: 79, status: 'clean', note: '' },
  { id: 10, wing: '9-16', building: 'south', type: '1BR Queen Suite', rate: 79, status: 'dirty', note: 'Check-in 3 PM' },
  { id: 11, wing: '9-16', building: 'south', type: '2-Queen Suite', rate: 89, status: 'occupied', note: '' },
  { id: 12, wing: '9-16', building: 'south', type: '2BR 2-Queen Suite', rate: 94, status: 'cleaning', note: '12 min elapsed' },
  { id: 13, wing: '9-16', building: 'south', type: 'Studio Queen Suite', rate: 69, status: 'clean', note: '' },
  { id: 14, wing: '9-16', building: 'south', type: '1BR Queen Suite', rate: 79, status: 'occupied', note: '' },
  { id: 15, wing: '9-16', building: 'south', type: '2-Queen Suite', rate: 89, status: 'dirty', note: 'High priority turnover' },
  { id: 16, wing: '9-16', building: 'south', type: '2BR 2-Queen Suite', rate: 94, status: 'clean', note: '' },
  { id: 17, wing: '17-32', building: 'north', type: '2-Queen Suite', rate: 89, status: 'occupied', note: '' },
  { id: 18, wing: '17-32', building: 'north', type: '2BR 2-Queen Suite', rate: 94, status: 'dirty', note: 'High priority turnover' },
  { id: 19, wing: '17-32', building: 'north', type: '1BR Queen Suite', rate: 79, status: 'cleaning', note: '8 min elapsed' },
  { id: 20, wing: '17-32', building: 'north', type: 'Studio Queen Suite', rate: 69, status: 'maint', note: 'Do not disturb' },
  { id: 21, wing: '17-32', building: 'north', type: '2-Queen Suite', rate: 89, status: 'clean', note: '' },
  { id: 22, wing: '17-32', building: 'north', type: '1BR Queen Suite', rate: 79, status: 'occupied', note: '' },
  { id: 23, wing: '17-32', building: 'north', type: '2BR 2-Queen Suite', rate: 94, status: 'dirty', note: '' },
  { id: 24, wing: '17-32', building: 'north', type: 'Accessible Queen Suite', rate: 79, status: 'occupied', note: '' },
  { id: 25, wing: '17-32', building: 'north', type: 'Studio Queen Suite', rate: 69, status: 'clean', note: '' },
  { id: 26, wing: '17-32', building: 'north', type: '1BR Queen Suite', rate: 79, status: 'occupied', note: '' },
  { id: 27, wing: '17-32', building: 'north', type: '2-Queen Suite', rate: 89, status: 'dirty', note: 'Extra towels requested' },
  { id: 28, wing: '17-32', building: 'north', type: '2BR 2-Queen Suite', rate: 94, status: 'occupied', note: '' },
  { id: 29, wing: '17-32', building: 'north', type: '1BR Queen Suite', rate: 79, status: 'dirty', note: '' },
  { id: 30, wing: '17-32', building: 'north', type: 'Studio Queen Suite', rate: 69, status: 'clean', note: '' },
  { id: 31, wing: '17-32', building: 'north', type: '1BR Queen Suite', rate: 79, status: 'clean', note: '' },
  { id: 32, wing: '17-32', building: 'north', type: '2-Queen Suite', rate: 89, status: 'dirty', note: '' },
];

const INITIAL_HK_TASKS: HousekeepingTask[] = [
  { id: 12, wing: '9-16', type: '2BR 2-Queen', status: 'cleaning', priority: 'normal', note: '12 min elapsed', staff: 'Maria G.' },
  { id: 19, wing: '17-32', type: '1BR Queen', status: 'cleaning', priority: 'normal', note: '8 min elapsed', staff: 'Rosa L.' },
  { id: 15, wing: '9-16', type: '2-Queen', status: 'dirty', priority: 'high', note: 'High priority turnover', staff: 'Maria G.' },
  { id: 18, wing: '17-32', type: '2BR 2-Queen', status: 'dirty', priority: 'high', note: 'High priority turnover', staff: 'Elena R.' },
  { id: 10, wing: '9-16', type: '1BR Queen', status: 'dirty', priority: 'high', note: 'Check-in 3:00 PM', staff: 'Rosa L.' },
  { id: 4, wing: '1-8', type: '1BR Queen', status: 'dirty', priority: 'normal', note: 'Late checkout 1:00 PM', staff: 'Unassigned' },
  { id: 27, wing: '17-32', type: '2-Queen', status: 'dirty', priority: 'normal', note: 'Extra towels requested', staff: 'Elena R.' },
  { id: 23, wing: '17-32', type: '2BR 2-Queen', status: 'dirty', priority: 'normal', note: 'Standard turnover', staff: 'Unassigned' },
  { id: 29, wing: '17-32', type: '1BR Queen', status: 'dirty', priority: 'normal', note: 'Standard turnover', staff: 'Unassigned' },
  { id: 32, wing: '17-32', type: '2-Queen', status: 'dirty', priority: 'normal', note: 'Standard turnover', staff: 'Unassigned' },
];

const INITIAL_RESERVATIONS: Reservation[] = [
  { id: 'OYO-8412', guest: 'Elena Martinez', dates: 'Dec 5–7', nights: 2, channel: 'OYO Direct', roomType: '1BR Queen Suite', suite: 'Suite 9', suiteId: 9, suiteState: 'ready', total: '$184.86', group: 'arrivals', note: 'Late arrival ~12:15 AM · Scanned after-hours door QR.' },
  { id: 'OYO-8419', guest: 'Kevin Brooks', dates: 'Dec 5–6', nights: 1, channel: 'Expedia', roomType: '1BR Queen Suite', suite: 'Suite 10', suiteId: 10, suiteState: 'dirty', total: '$92.43', group: 'arrivals', note: 'Assigned Suite 10 (currently dirty — needs turnover).' },
  { id: 'OYO-8424', guest: 'Nadia Patel', dates: 'Dec 5–8', nights: 3, channel: 'Booking.com', roomType: 'Studio Queen', suite: 'Suite 13', suiteId: 13, suiteState: 'ready', total: '$242.19', group: 'arrivals', note: 'Prepaid OTA virtual card · 2 guests.' },
  { id: 'OYO-8430', guest: 'Trevor Hill', dates: 'Dec 5–7', nights: 2, channel: 'OYO Direct', roomType: '2-Queen Suite', suite: 'Suite 21', suiteId: 21, suiteState: 'ready', total: '$208.26', group: 'arrivals', note: 'Requested ground floor near parking.' },
  { id: 'OYO-8435', guest: 'Angela Cruz', dates: 'Dec 5–7', nights: 2, channel: 'Expedia', roomType: '1BR Queen Suite', suite: 'Unassigned', suiteState: 'unassigned', total: '$184.86', group: 'arrivals', note: 'Needs clean 1BR Queen assignment.' },
  { id: 'OYO-8441', guest: 'Omar Hassan', dates: 'Dec 5–6', nights: 1, channel: 'Walk-In Hold', roomType: 'Studio Queen', suite: 'Unassigned', suiteState: 'unassigned', total: '$80.73', group: 'arrivals', note: 'Self check-in QR pending ID upload.' },
  { id: 'OYO-8390', guest: 'Marcus Vance', dates: 'Dec 3–6', nights: 3, channel: 'OYO Direct', roomType: '2-Queen Suite', suite: 'Suite 11', suiteId: 11, suiteState: 'occupied', total: '$312.39', group: 'inhouse', note: 'Balance due $184.86 on folio.' },
  { id: 'OYO-8394', guest: 'Priya Nair', dates: 'Dec 4–6', nights: 2, channel: 'Booking.com', roomType: '1BR Queen Suite', suite: 'Suite 14', suiteId: 14, suiteState: 'occupied', total: '$184.86', group: 'inhouse', note: 'Extended 1 night.' },
  { id: 'OYO-8398', guest: 'David Morales', dates: 'Dec 5–6', nights: 1, channel: 'Walk-In', roomType: '1BR Queen Suite', suite: 'Suite 1', suiteId: 1, suiteState: 'occupied', total: '$92.43', group: 'inhouse', note: 'Checked in at 4:10 PM.' },
];

const INITIAL_FOLIOS: Folio[] = [
  { id: 11, suiteType: '2-Queen', guest: 'Marcus Vance', nights: 3, rate: 89, paid: 127.53, method: 'Visa •••• 1902', hold: true },
  { id: 14, suiteType: '1BR Queen', guest: 'Priya Nair', nights: 2, rate: 79, paid: 100.00, method: 'Cash + $50 Hold', hold: true },
  { id: 1, suiteType: '1BR Queen', guest: 'David Morales', nights: 1, rate: 79, paid: 49.89, method: 'Mastercard •••• 8814', hold: true },
  { id: 3, suiteType: '2-Queen', guest: 'Hannah Brooks', nights: 2, rate: 89, paid: 208.26, method: 'OTA Virtual Card', hold: true },
  { id: 6, suiteType: '2BR 2-Queen', guest: 'Carlos Mendoza', nights: 3, rate: 94, paid: 329.94, method: 'Visa •••• 3011', hold: true },
  { id: 17, suiteType: '2-Queen', guest: 'Sarah Jenkins', nights: 1, rate: 89, paid: 104.13, method: 'Cash + $50 Hold', hold: true },
  { id: 22, suiteType: '1BR Queen', guest: 'Omar Farooq', nights: 2, rate: 79, paid: 184.86, method: 'Amex •••• 5002', hold: true },
  { id: 24, suiteType: 'Accessible Queen', guest: 'Linda Chen', nights: 2, rate: 79, paid: 184.86, method: 'OTA Virtual Card', hold: true },
];

const INITIAL_TICKETS: MaintTicket[] = [
  { id: 7, suiteType: '1BR Queen', wing: '1-8', kind: 'maint', priority: 'Urgent', issue: 'AC leak reported', owner: 'Carlos R. (Tech)', reported: '9:15 PM · Dec 5', note: 'AC leak reported near entry; condensate pan cleared and drip tray placed.', resolved: false },
  { id: 2, suiteType: 'Studio Queen', wing: '1-8', kind: 'dnd', priority: 'Privacy', issue: 'Guest requested privacy', owner: 'Front Desk', reported: '6:40 PM · Dec 5', note: 'DND tag on door; skip housekeeping service until guest checks out.', resolved: false },
  { id: 20, suiteType: 'Studio Queen', wing: '17-32', kind: 'dnd', priority: 'Privacy', issue: 'Do not disturb', owner: 'Front Desk', reported: '7:10 PM · Dec 5', note: 'Guest requested no entry until 11:00 AM tomorrow.', resolved: false },
  { id: 16, suiteType: '2BR 2-Queen', wing: '9-16', kind: 'maint', priority: 'Resolved', issue: 'Smart lock battery replaced', owner: 'Carlos R. (Tech)', reported: '3:20 PM · Dec 5', note: 'Replaced 4 AA lithium cells and tested PIN 4829#.', resolved: true },
];

const INITIAL_THREADS: MessageThread[] = [
  {
    id: 'door-1',
    suiteId: 9,
    title: 'Door Arrival · WhatsApp',
    subtitle: 'Scanned oyo.theroyeffect.com/arrival · 11:57 PM',
    tag: 'At Door',
    tagClass: 'bg-status-cleaning-bg text-status-cleaning',
    preview: "I'm at the door — reservation under Martinez.",
    unread: true,
    messages: [
      { from: 'guest', text: "I'm at the door. Reservation under Elena Martinez.", time: '11:57 PM' },
      { from: 'desk', text: "Welcome to OYO Houston Galleria (#90631)! We're verifying your ID now and opening the lobby door.", time: '11:58 PM' },
    ],
  },
  {
    id: 'suite-11',
    suiteId: 11,
    title: 'Suite 11 · Marcus Vance',
    subtitle: 'Room QR Chat · oyo.theroyeffect.com/suite/11',
    tag: 'In-House',
    tagClass: 'bg-light-tertiary-container text-light-on-tertiary-container',
    preview: 'Can we get 2 extra bath towels?',
    unread: false,
    messages: [
      { from: 'guest', text: 'Hi front desk, can we get 2 extra bath towels for Suite 11?', time: '11:41 PM' },
      { from: 'desk', text: 'Of course, Maria from housekeeping is bringing them up now.', time: '11:43 PM' },
    ],
  },
  {
    id: 'suite-27',
    suiteId: 27,
    title: 'Suite 27 · Check-In QR',
    subtitle: 'Self Check-In · oyo.theroyeffect.com/suite/27',
    tag: 'Self Check-In',
    tagClass: 'bg-light-secondary-container text-light-on-secondary-container',
    preview: 'Uploaded TX ID for early morning arrival.',
    unread: true,
    messages: [
      { from: 'guest', text: "Scanned the QR link and uploaded my TX Driver's License for Suite 27.", time: '11:15 PM' },
    ],
  },
  {
    id: 'suite-14',
    suiteId: 14,
    title: 'Suite 14 · Priya Nair',
    subtitle: 'Room QR Chat · oyo.theroyeffect.com/suite/14',
    tag: 'In-House',
    tagClass: 'bg-light-tertiary-container text-light-on-tertiary-container',
    preview: 'What is the Wi-Fi password again?',
    unread: false,
    messages: [
      { from: 'guest', text: 'Hi! What is the guest Wi-Fi password?', time: '10:50 PM' },
      { from: 'desk', text: 'Network: OYO_90631_Guest · Passcode: OYO3101', time: '10:51 PM' },
    ],
  },
];

const INITIAL_AUDIT_EVENTS: AuditEvent[] = [
  { time: '11:58 PM', area: 'Cash & Folios', event: 'PM cash drawer verified ($444.00)', actor: 'Property Manager', state: 'verified' },
  { time: '11:45 PM', area: 'Suite 11', event: 'Open folio balance ($184.86 due)', actor: 'System Check', state: 'exception' },
  { time: '11:30 PM', area: 'Door QR', event: 'After-hours arrival sheet active', actor: 'Property Manager', state: 'verified' },
  { time: '10:15 PM', area: 'OTAs', event: 'Expedia & Booking.com rates synced', actor: 'Auto-Sync', state: 'verified' },
  { time: '9:15 PM', area: 'Suite 7', event: 'Maint hold logged (AC leak)', actor: 'Carlos R.', state: 'exception' },
  { time: '8:00 PM', area: 'Housekeeping', event: '9 clean suites passed QC check', actor: 'Maria G.', state: 'verified' },
];

export interface RoomImportEntry {
  id: number;
  type: string;
  rate?: number;
  side?: PropertySide;
  wing?: WingId;
  building?: BuildingId;
  note?: string;
}

interface PropertyContextValue {
  activeRoute: NavRoute;
  navigate: (route: NavRoute) => void;

  oyoViewOnly: boolean;
  setOyoViewOnly: React.Dispatch<React.SetStateAction<boolean>>;

  suites: Suite[];
  hasCustomRoomList: boolean;
  updateSuiteStatus: (id: number, status: SuiteStatus, note?: string) => void;
  addSuite: (id: number, wing: WingId, type: string, note: string) => boolean;
  addGarageRooms50: () => { addedCount: number; skippedCount: number };
  importRoomList: (
    entries: RoomImportEntry[],
    mode: 'merge' | 'replace'
  ) => { addedCount: number; updatedCount: number; totalCount: number };

  shiftCheckins: number;
  shiftCheckouts: number;
  shiftTurned: number;

  hkTasks: HousekeepingTask[];
  assignHkStaff: (suiteId: number, staff: string) => void;
  autoAssignDirty: () => void;
  updateHkStatus: (suiteId: number, status: 'dirty' | 'cleaning' | 'clean') => void;

  reservations: Reservation[];
  assignReservationSuite: (resId: string) => void;

  folios: Folio[];
  selectedFolioId: number;
  setSelectedFolioId: (id: number) => void;
  shiftCollected: number;
  shiftCardCollected: number;
  shiftCashCollected: number;
  processFolioPayment: (suiteId: number, amount: number, tender: string) => void;
  releaseFolioHold: (suiteId: number) => void;

  internalTransfers: InternalTransferRecord[];
  moveGuest: (params: {
    fromSuiteId: number;
    toSuiteId: number;
    reason?: string;
    internalOnly: boolean;
  }) => { ok: boolean; error?: string; record?: InternalTransferRecord };

  tickets: MaintTicket[];
  clearTicket: (suiteId: number) => void;
  addWorkOrder: (suiteId: number, kind: 'maint' | 'dnd', priority: 'Urgent' | 'Privacy' | 'Standard', issue: string, owner: string, note: string) => void;

  threads: MessageThread[];
  sendMessage: (threadId: string, from: 'desk' | 'guest', text: string) => void;
  markThreadRead: (threadId: string) => void;

  auditEvents: AuditEvent[];
  auditPosted: boolean;
  postNightAudit: () => void;

  drawerClosed: boolean;
  closeDrawer: () => void;

  keycardDraft: KeycardSlipDraft;
  setKeycardDraft: React.Dispatch<React.SetStateAction<KeycardSlipDraft>>;

  checkInPrefill: CheckInPrefill | null;
  openCheckInWithPrefill: (prefill: CheckInPrefill) => void;
  completeGuestCheckIn: (params: {
    suiteId: number;
    guestName: string;
    nights: number;
    paymentMethod: string;
    holdCollected: boolean;
  }) => void;
  submitPublicEnquiry: (params: {
    guestName: string;
    phone: string;
    email?: string;
    dates: string;
    roomCategory: string;
  }) => void;
}

const PropertyContext = createContext<PropertyContextValue | null>(null);

function loadInitialSuites(): Suite[] {
  const withGuests = INITIAL_SUITES.map(s => {
    const folio = INITIAL_FOLIOS.find(f => f.id === s.id);
    return {
      ...s,
      side: getSuiteSide(s),
      building: getBuildingForSuite(s),
      guestName: folio?.guest || s.guestName,
    };
  });
  try {
    const raw = window.localStorage.getItem(LOCAL_ROOMS_KEY);
    if (!raw) return withGuests;
    const parsed = JSON.parse(raw) as Suite[];
    if (!Array.isArray(parsed) || parsed.length === 0) return withGuests;
    return parsed
      .filter(r => r && Number.isInteger(r.id) && r.id >= 1 && r.id <= 999)
      .map(r => ({
        ...r,
        side: getSuiteSide(r),
        building: getBuildingForSuite(r),
      }))
      .sort((a, b) => a.id - b.id);
  } catch {
    return withGuests;
  }
}

function loadInitialTransfers(): InternalTransferRecord[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_TRANSFERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as InternalTransferRecord[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export const PropertyProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAdmin, syncedRooms, syncedTransfers, saveSyncedRooms, recordSyncedTransfer } = useFirebaseQr();

  const [activeRoute, setActiveRoute] = useState<NavRoute>('front-desk');
  const [oyoViewOnly, setOyoViewOnly] = useState(false);
  const [suites, setSuites] = useState<Suite[]>(loadInitialSuites);
  const [localTransfers, setLocalTransfers] = useState<InternalTransferRecord[]>(loadInitialTransfers);
  const [shiftCheckins, setShiftCheckins] = useState(0);
  const [shiftCheckouts, setShiftCheckouts] = useState(0);
  const [shiftTurned, setShiftTurned] = useState(0);

  const [hkTasks, setHkTasks] = useState<HousekeepingTask[]>(INITIAL_HK_TASKS);
  const [reservations, setReservations] = useState<Reservation[]>(INITIAL_RESERVATIONS);
  const [folios, setFolios] = useState<Folio[]>(INITIAL_FOLIOS);
  const [selectedFolioId, setSelectedFolioId] = useState<number>(11);
  const [shiftCollected, setShiftCollected] = useState(1428.5);
  const [shiftCardCollected, setShiftCardCollected] = useState(984.5);
  const [shiftCashCollected, setShiftCashCollected] = useState(444.0);

  const [tickets, setTickets] = useState<MaintTicket[]>(INITIAL_TICKETS);
  const [threads, setThreads] = useState<MessageThread[]>(INITIAL_THREADS);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(INITIAL_AUDIT_EVENTS);
  const [auditPosted, setAuditPosted] = useState(false);
  const [drawerClosed, setDrawerClosed] = useState(false);

  const [keycardDraft, setKeycardDraft] = useState<KeycardSlipDraft>({
    suiteId: 9,
    guestName: 'Elena Martinez',
    doorPin: generateDoorPin(),
    checkout: 'Dec 7 · 11:00 AM',
    includeQr: true,
    includeContacts: true,
  });

  const [checkInPrefill, setCheckInPrefill] = useState<CheckInPrefill | null>(null);

  // Persist local room cache
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_ROOMS_KEY, JSON.stringify(suites));
    } catch {
      // Ignore quota errors
    }
  }, [suites]);

  // Persist local internal transfer cache
  useEffect(() => {
    try {
      window.localStorage.setItem(LOCAL_TRANSFERS_KEY, JSON.stringify(localTransfers));
    } catch {
      // Ignore quota errors
    }
  }, [localTransfers]);

  // Merge cloud-synced rooms from Firestore across devices (preserving Sage Rd 1–32 if not yet stored)
  useEffect(() => {
    if (!isAdmin || !syncedRooms || syncedRooms.length === 0) return;
    setSuites(prev => {
      const byId = new Map<number, Suite>();
      prev.forEach(s => byId.set(s.id, s));
      syncedRooms.forEach(remote => {
        const existing = byId.get(remote.id);
        byId.set(remote.id, {
          ...remote,
          building: getBuildingForSuite(remote),
          internalNote: existing?.internalNote,
        });
      });
      return Array.from(byId.values()).sort((a, b) => a.id - b.id);
    });
  }, [isAdmin, syncedRooms]);

  const internalTransfers = useMemo(() => {
    const byId = new Map<string, InternalTransferRecord>();
    syncedTransfers.forEach(t => byId.set(t.id, t));
    localTransfers.forEach(t => {
      if (!byId.has(t.id)) byId.set(t.id, t);
    });
    return Array.from(byId.values());
  }, [syncedTransfers, localTransfers]);

  const hasCustomRoomList = useMemo(
    () => suites.some(s => getSuiteSide(s) === 'garage' || s.id > 32),
    [suites]
  );

  const navigate = (route: NavRoute) => {
    setActiveRoute(route);
  };

  const appendAudit = (
    area: string,
    event: string,
    actor = 'Property Manager',
    state: 'verified' | 'exception' = 'verified',
    internalOnly = false
  ) => {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    setAuditEvents(prev => [{ time: timeStr, area, event, actor, state, internalOnly }, ...prev]);
  };

  const updateSuiteStatus = (id: number, newStatus: SuiteStatus, note?: string) => {
    const target = suites.find(s => s.id === id);
    if (!target) return;

    const oldStatus = target.status;
    if (oldStatus !== newStatus) {
      if (newStatus === 'occupied' && oldStatus === 'clean') setShiftCheckins(c => c + 1);
      if (newStatus === 'dirty' && oldStatus === 'occupied') setShiftCheckouts(c => c + 1);
      if (newStatus === 'clean' && (oldStatus === 'cleaning' || oldStatus === 'dirty')) {
        setShiftTurned(c => c + 1);
      }
    }

    const updatedSuite: Suite = {
      ...target,
      status: newStatus,
      note: note !== undefined ? note : target.note,
      guestName: newStatus === 'occupied' ? target.guestName : undefined,
    };

    setSuites(prev => prev.map(s => (s.id === id ? updatedSuite : s)));
    if (isAdmin) {
      void saveSyncedRooms([updatedSuite]);
    }

    // Keep housekeeping queue synchronized
    if (newStatus === 'dirty' || newStatus === 'cleaning' || newStatus === 'clean') {
      setHkTasks(prev => {
        const exists = prev.find(t => t.id === id);
        if (exists) {
          return prev.map(t => (t.id === id ? { ...t, status: newStatus } : t));
        }
        if (newStatus === 'dirty' || newStatus === 'cleaning') {
          return [
            {
              id: target.id,
              wing: target.wing,
              type: target.type.replace(' Suite', ''),
              status: newStatus,
              priority: 'normal',
              note: note || 'Turnover requested',
              staff: 'Unassigned',
            },
            ...prev,
          ];
        }
        return prev;
      });
    }
  };

  const addSuite = (id: number, wing: WingId, type: string, note: string): boolean => {
    if (suites.some(s => s.id === id)) return false;
    const rate = RATE_BY_TYPE[type] ?? 79;
    const side: PropertySide = wing === 'garage' ? 'garage' : 'oyo';
    const building: BuildingId = getBuildingForWing(wing);
    const newSuite: Suite = { id, wing, side, building, type, rate, status: 'clean', note };
    setSuites(prev => [...prev, newSuite].sort((a, b) => a.id - b.id));
    if (isAdmin) {
      void saveSyncedRooms([newSuite]);
    }
    appendAudit(
      `Suite ${id}`,
      `Added ${type} (${side === 'garage' ? 'Garage' : `Rm ${wing}`}) to inventory`,
      'Property Manager',
      'verified',
      side === 'garage'
    );
    return true;
  };

  const addGarageRooms50 = (): { addedCount: number; skippedCount: number } => {
    const existingIds = new Set(suites.map(s => s.id));
    const toAdd: Suite[] = [];
    let skippedCount = 0;

    for (let roomNum = 101; roomNum <= 150; roomNum++) {
      if (existingIds.has(roomNum)) {
        skippedCount += 1;
        continue;
      }
      toAdd.push({
        id: roomNum,
        wing: 'garage',
        side: 'garage',
        building: 'garage',
        type: 'Standard Room',
        rate: 69,
        status: 'clean',
        note: '',
      });
    }

    if (toAdd.length > 0) {
      setSuites(prev => [...prev, ...toAdd].sort((a, b) => a.id - b.id));
      if (isAdmin) {
        void saveSyncedRooms(toAdd);
      }
      appendAudit(
        'Garage Wing',
        `Added ${toAdd.length} Garage rooms (101–150 · Standard Room, Clean)`,
        'Property Manager',
        'verified',
        true
      );
    }

    return { addedCount: toAdd.length, skippedCount };
  };

  const importRoomList = (
    entries: RoomImportEntry[],
    mode: 'merge' | 'replace'
  ): { addedCount: number; updatedCount: number; totalCount: number } => {
    const cleanedEntries = entries
      .filter(e => Number.isInteger(e.id) && e.id >= 1 && e.id <= 999)
      .reduce<Map<number, RoomImportEntry>>((acc, e) => {
        acc.set(e.id, e);
        return acc;
      }, new Map());

    const existingMap = new Map<number, Suite>(suites.map(s => [s.id, s]));
    const nextMap = new Map<number, Suite>();
    const toSync: Suite[] = [];
    const toRemove: number[] = [];
    let addedCount = 0;
    let updatedCount = 0;

    if (mode === 'merge') {
      existingMap.forEach((s, id) => nextMap.set(id, s));
    } else {
      // Keep Sage Rd 1–32 if replacing only garage list? No — full replace preserves occupied status if ID matches, removes unlisted IDs
      existingMap.forEach((_, id) => {
        if (!cleanedEntries.has(id)) {
          toRemove.push(id);
        }
      });
    }

    cleanedEntries.forEach((entry, id) => {
      const prev = existingMap.get(id);
      const side: PropertySide = entry.side ?? (entry.wing === 'garage' || id >= 100 ? 'garage' : 'oyo');
      const wing: WingId = entry.wing ?? getWingForRoomId(id, side);
      const building: BuildingId = entry.building ?? getBuildingForSuite({ id, wing, side });
      const type = entry.type.trim() || 'Standard Room';
      const rate = entry.rate && entry.rate > 0 ? entry.rate : RATE_BY_TYPE[type] ?? prev?.rate ?? 69;

      if (prev) {
        const updated: Suite = {
          ...prev,
          wing,
          side,
          building,
          type,
          rate,
          note: entry.note !== undefined ? entry.note : prev.note,
        };
        nextMap.set(id, updated);
        toSync.push(updated);
        updatedCount += 1;
      } else {
        const created: Suite = {
          id,
          wing,
          side,
          building,
          type,
          rate,
          status: 'clean',
          note: entry.note ?? '',
        };
        nextMap.set(id, created);
        toSync.push(created);
        addedCount += 1;
      }
    });

    const sortedNext = Array.from(nextMap.values()).sort((a, b) => a.id - b.id);
    setSuites(sortedNext);

    if (isAdmin) {
      void saveSyncedRooms(toSync, toRemove);
    }

    appendAudit(
      'Room Inventory',
      `${mode === 'replace' ? 'Replaced' : 'Merged'} room list (${addedCount} added, ${updatedCount} updated, ${sortedNext.length} total)`,
      'Property Manager',
      'verified',
      true
    );

    return { addedCount, updatedCount, totalCount: sortedNext.length };
  };

  const moveGuest: PropertyContextValue['moveGuest'] = ({
    fromSuiteId,
    toSuiteId,
    reason = '',
    internalOnly,
  }) => {
    if (fromSuiteId === toSuiteId) {
      return { ok: false, error: 'Select a different destination room.' };
    }
    const sourceSuite = suites.find(s => s.id === fromSuiteId);
    const targetSuite = suites.find(s => s.id === toSuiteId);

    if (!sourceSuite || sourceSuite.status !== 'occupied') {
      return { ok: false, error: `Suite ${fromSuiteId} is not currently occupied.` };
    }
    if (!targetSuite || targetSuite.status !== 'clean') {
      return { ok: false, error: `Suite ${toSuiteId} must be clean and ready before moving a guest.` };
    }

    const fromSide = getSuiteSide(sourceSuite);
    const toSide = getSuiteSide(targetSuite);
    const isCrossSide = fromSide !== toSide;
    const hideFromOyo = Boolean(internalOnly);

    const sourceFolio = folios.find(f => f.id === fromSuiteId);
    const guestName =
      sourceFolio?.guest ||
      sourceSuite.guestName ||
      sourceSuite.note.replace(/^Guest:\s*/i, '').trim() ||
      'In-House Guest';

    const nowTime = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    const transferId = `trf-${fromSuiteId}-to-${toSuiteId}-${Date.now()}`;
    const trimmedReason = reason.trim();

    // Calculate exact balance to move with matching double-entry lines on both folios
    const sourceCalc = sourceFolio ? calcFolio(sourceFolio) : null;
    const transferAmount = sourceCalc ? sourceCalc.balance : 0;
    const holdTransferred = Boolean(sourceFolio?.hold);

    const outLine: FolioLineItem = {
      id: `${transferId}-out`,
      label: `Balance transfer out → Suite ${toSuiteId}${toSide === 'garage' ? ' (Garage)' : ''}${
        trimmedReason ? ` · ${trimmedReason}` : ''
      }`,
      oyoLabel: hideFromOyo ? 'Desk folio adjustment / settled' : `Balance transfer out → Suite ${toSuiteId}`,
      amount: -transferAmount,
      time: nowTime,
      kind: 'transfer_out',
      linkedSuiteId: toSuiteId,
      internalOnly: hideFromOyo,
    };

    const inLine: FolioLineItem = {
      id: `${transferId}-in`,
      label: `Balance transfer in ← Suite ${fromSuiteId}${fromSide === 'garage' ? ' (Garage)' : ''}${
        trimmedReason ? ` · ${trimmedReason}` : ''
      }`,
      oyoLabel: hideFromOyo ? 'Carried stay balance' : `Balance transfer in ← Suite ${fromSuiteId}`,
      amount: transferAmount,
      time: nowTime,
      kind: 'transfer_in',
      linkedSuiteId: fromSuiteId,
      internalOnly: hideFromOyo,
    };

    const internalNoteText = `Internal transfer: ${guestName} moved Suite ${fromSuiteId} (${fromSide.toUpperCase()}) → Suite ${toSuiteId} (${toSide.toUpperCase()}) · $${transferAmount.toFixed(
      2
    )} transferred${trimmedReason ? ` · ${trimmedReason}` : ''}`;

    // Update both folios with matching balance lines
    setFolios(prev => {
      const updated = prev.map(f => {
        if (f.id !== fromSuiteId) return f;
        return {
          ...f,
          hold: false,
          closedByTransferTo: toSuiteId,
          internalTransferNote: internalNoteText,
          adjustments: [...(f.adjustments ?? []), outLine],
        };
      });

      const existingDest = updated.find(f => f.id === toSuiteId);
      const nextDestFolio: Folio = {
        id: toSuiteId,
        side: toSide,
        suiteType: targetSuite.type.replace(' Suite', ''),
        guest: guestName,
        nights: sourceFolio?.nights ?? 1,
        rate: 0, // Original room + tax remain accounted on Suite A; exact balance carries via matching transfer line
        paid: 0,
        method: sourceFolio?.method || 'Card on file',
        hold: holdTransferred,
        adjustments: [...(existingDest?.adjustments ?? []), inLine],
        internalTransferNote: internalNoteText,
      };

      if (existingDest) {
        return updated.map(f => (f.id === toSuiteId ? nextDestFolio : f));
      }
      return [nextDestFolio, ...updated];
    });

    // Update both suites cleanly (keeping OYO-visible notes clean if internalOnly is enabled)
    const updatedSourceSuite: Suite = {
      ...sourceSuite,
      status: 'dirty',
      guestName: undefined,
      note: hideFromOyo ? 'Vacated · Turnover needed' : `Moved to Suite ${toSuiteId}`,
      internalNote: internalNoteText,
    };

    const updatedTargetSuite: Suite = {
      ...targetSuite,
      status: 'occupied',
      guestName,
      note: hideFromOyo
        ? toSide === 'oyo'
          ? `Guest: ${guestName}`
          : `Guest: ${guestName} · Private transfer from #${fromSuiteId}`
        : `Guest: ${guestName} (from Suite ${fromSuiteId})`,
      internalNote: internalNoteText,
    };

    setSuites(prev =>
      prev.map(s => {
        if (s.id === fromSuiteId) return updatedSourceSuite;
        if (s.id === toSuiteId) return updatedTargetSuite;
        return s;
      })
    );

    // Queue source suite for housekeeping turnover
    setHkTasks(prev => {
      const hkNote = hideFromOyo
        ? 'Vacated · Turnover needed'
        : `Guest moved to Suite ${toSuiteId} · Turnover needed`;
      const exists = prev.find(t => t.id === fromSuiteId);
      if (exists) {
        return prev.map(t => (t.id === fromSuiteId ? { ...t, status: 'dirty', note: hkNote } : t));
      }
      return [
        {
          id: sourceSuite.id,
          wing: sourceSuite.wing,
          type: sourceSuite.type.replace(' Suite', ''),
          status: 'dirty',
          priority: 'normal',
          note: hkNote,
          staff: 'Unassigned',
        },
        ...prev,
      ];
    });

    // Update reservation suite assignment only when move is visible on OYO side
    if (!hideFromOyo || !isCrossSide) {
      setReservations(prev =>
        prev.map(r =>
          r.suiteId === fromSuiteId && r.group === 'inhouse'
            ? { ...r, suite: `Suite ${toSuiteId}`, suiteId: toSuiteId }
            : r
        )
      );
    }

    // Update keycard draft if it referenced the old suite
    setKeycardDraft(prev =>
      prev.suiteId === fromSuiteId
        ? {
            ...prev,
            suiteId: toSuiteId,
            guestName,
            doorPin: generateDoorPin(),
          }
        : prev
    );

    const record: InternalTransferRecord = {
      id: transferId,
      guestName,
      fromSuiteId,
      fromSide,
      toSuiteId,
      toSide,
      amountTransferred: transferAmount,
      holdTransferred,
      reason: trimmedReason || (isCrossSide ? 'Cross-side relocation' : 'Room move'),
      internalOnly: hideFromOyo,
      time: nowTime,
      actor: 'Property Manager',
    };

    setLocalTransfers(prev => [record, ...prev]);

    if (isAdmin) {
      void saveSyncedRooms([updatedSourceSuite, updatedTargetSuite]);
      void recordSyncedTransfer(record);
    }

    appendAudit(
      hideFromOyo ? 'Internal Transfer' : `Suite ${fromSuiteId} → ${toSuiteId}`,
      `${guestName} moved Suite ${fromSuiteId} (${fromSide.toUpperCase()}) → Suite ${toSuiteId} (${toSide.toUpperCase()}) · $${transferAmount.toFixed(
        2
      )} matched on both folios${trimmedReason ? ` (${trimmedReason})` : ''}`,
      'Property Manager',
      'verified',
      hideFromOyo
    );

    return { ok: true, record };
  };

  const assignHkStaff = (suiteId: number, staff: string) => {
    setHkTasks(prev => prev.map(t => (t.id === suiteId ? { ...t, staff } : t)));
  };

  const autoAssignDirty = () => {
    const pool = ['Maria G.', 'Rosa L.', 'Elena R.'];
    let idx = 0;
    setHkTasks(prev =>
      prev.map(t => {
        if (t.staff === 'Unassigned' && t.status !== 'clean') {
          const assigned = pool[idx % pool.length];
          idx += 1;
          return { ...t, staff: assigned };
        }
        return t;
      })
    );
  };

  const updateHkStatus = (suiteId: number, status: 'dirty' | 'cleaning' | 'clean') => {
    setHkTasks(prev => prev.map(t => (t.id === suiteId ? { ...t, status } : t)));
    updateSuiteStatus(suiteId, status);
    if (status === 'clean') {
      const task = hkTasks.find(t => t.id === suiteId);
      appendAudit(`Suite ${suiteId}`, 'Passed QC & marked clean', task?.staff || 'Housekeeping', 'verified');
    }
  };

  const assignReservationSuite = (resId: string) => {
    setReservations(prev => {
      const reservedIds = new Set(
        prev
          .filter(item => item.id !== resId && item.group === 'arrivals' && item.suiteId)
          .map(item => item.suiteId as number)
      );
      return prev.map(r => {
        if (r.id !== resId) return r;
        const availableClean = suites.filter(s => s.status === 'clean' && !reservedIds.has(s.id));
        const cleanMatch =
          availableClean.find(s =>
            s.type.toLowerCase().includes(r.roomType.toLowerCase().split(' ')[0])
          ) ||
          availableClean[0] ||
          suites.find(s => s.status === 'clean');
        const chosenId = cleanMatch ? cleanMatch.id : r.id === 'OYO-8435' ? 8 : 25;
        return {
          ...r,
          suite: `Suite ${chosenId}`,
          suiteId: chosenId,
          suiteState: 'ready',
        };
      });
    });
  };

  const processFolioPayment = (suiteId: number, amount: number, tender: string) => {
    if (amount <= 0) return;
    setFolios(prev =>
      prev.map(f => (f.id === suiteId ? { ...f, paid: Number((f.paid + amount).toFixed(2)) } : f))
    );
    setShiftCollected(c => Number((c + amount).toFixed(2)));
    if (tender.toLowerCase().includes('cash')) {
      setShiftCashCollected(c => Number((c + amount).toFixed(2)));
    } else {
      setShiftCardCollected(c => Number((c + amount).toFixed(2)));
    }
    appendAudit(`Suite ${suiteId}`, `Payment collected ($${amount.toFixed(2)} via ${tender})`, 'Property Manager', 'verified');
  };

  const releaseFolioHold = (suiteId: number) => {
    setFolios(prev => prev.map(f => (f.id === suiteId ? { ...f, hold: false } : f)));
    appendAudit(`Suite ${suiteId}`, '$50.00 incidental deposit hold released', 'Property Manager', 'verified');
  };

  const clearTicket = (suiteId: number) => {
    setTickets(prev => prev.map(t => (t.id === suiteId ? { ...t, resolved: true, priority: 'Resolved' } : t)));
    updateSuiteStatus(suiteId, 'dirty', 'Hold cleared — needs turnover');
    appendAudit(`Suite ${suiteId}`, 'Maint / DND hold cleared -> Housekeeping', 'Property Manager', 'verified');
  };

  const addWorkOrder = (
    suiteId: number,
    kind: 'maint' | 'dnd',
    priority: 'Urgent' | 'Privacy' | 'Standard',
    issue: string,
    owner: string,
    note: string
  ) => {
    const suite = suites.find(s => s.id === suiteId);
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }) + ' · Dec 5';
    const newTicket: MaintTicket = {
      id: suiteId,
      suiteType: suite ? suite.type.replace(' Suite', '') : '1BR Queen',
      wing: suite?.wing || '1-8',
      kind,
      priority,
      issue,
      owner,
      reported: nowStr,
      note,
      resolved: false,
    };
    setTickets(prev => [newTicket, ...prev.filter(t => t.id !== suiteId || t.resolved)]);
    updateSuiteStatus(suiteId, 'maint', issue);
    appendAudit(`Suite ${suiteId}`, `${kind === 'maint' ? 'Maint hold' : 'DND hold'} logged (${issue})`, owner, 'exception');
  };

  const sendMessage = (threadId: string, from: 'desk' | 'guest', text: string) => {
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    setThreads(prev =>
      prev.map(t =>
        t.id === threadId
          ? {
              ...t,
              preview: text,
              unread: from === 'guest',
              messages: [...t.messages, { from, text, time: nowStr }],
            }
          : t
      )
    );
  };

  const markThreadRead = (threadId: string) => {
    setThreads(prev => prev.map(t => (t.id === threadId ? { ...t, unread: false } : t)));
  };

  const postNightAudit = () => {
    setAuditPosted(true);
    appendAudit('Night Audit', 'Business date Sat, Dec 5, 2026 posted & locked', 'Property Manager', 'verified');
  };

  const closeDrawer = () => {
    setDrawerClosed(true);
    appendAudit('Cash & Folios', `PM shift drawer closed ($${shiftCollected.toFixed(2)} total)`, 'Property Manager', 'verified');
  };

  const openCheckInWithPrefill = (prefill: CheckInPrefill) => {
    setCheckInPrefill(prefill);
    setActiveRoute('guest-checkin');
  };

  const completeGuestCheckIn = ({
    suiteId,
    guestName,
    nights,
    paymentMethod,
    holdCollected,
  }: {
    suiteId: number;
    guestName: string;
    nights: number;
    paymentMethod: string;
    holdCollected: boolean;
  }) => {
    const suite = suites.find(s => s.id === suiteId);
    const rate = suite?.rate ?? 79;
    const room = nights * rate;
    const tax = Number((room * 0.17).toFixed(2));
    const total = Number((room + tax).toFixed(2));

    updateSuiteStatus(suiteId, 'occupied', `Guest: ${guestName}`);
    setSuites(prev => prev.map(s => (s.id === suiteId ? { ...s, guestName } : s)));

    setFolios(prev => {
      const existing = prev.find(f => f.id === suiteId);
      const nextFolio: Folio = {
        id: suiteId,
        side: getSuiteSide(suite),
        suiteType: suite ? suite.type.replace(' Suite', '') : '1BR Queen',
        guest: guestName,
        nights,
        rate,
        paid: paymentMethod.includes('OTA') ? total : 0,
        method: paymentMethod,
        hold: holdCollected,
      };
      if (existing) {
        return prev.map(f => (f.id === suiteId ? nextFolio : f));
      }
      return [nextFolio, ...prev];
    });

    const safeNights = Math.max(1, nights);
    const checkoutDate = new Date(2026, 11, 5 + safeNights);
    const checkoutStr = `${checkoutDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })} · 11:00 AM`;

    setReservations(prev =>
      prev.map(r => {
        if (r.guest.toLowerCase() === guestName.toLowerCase()) {
          return { ...r, suite: `Suite ${suiteId}`, suiteId, suiteState: 'occupied', group: 'inhouse' };
        }
        // Prevent double-booking if another pending arrival was pre-assigned to this suite
        if (r.group === 'arrivals' && r.suiteId === suiteId) {
          return { ...r, suite: 'Unassigned', suiteId: undefined, suiteState: 'unassigned' };
        }
        return r;
      })
    );

    const generatedPin = generateDoorPin();
    setKeycardDraft({
      suiteId,
      guestName,
      doorPin: generatedPin,
      checkout: checkoutStr,
      includeQr: true,
      includeContacts: true,
    });

    appendAudit(`Suite ${suiteId}`, `Guest check-in completed (${guestName}, ${safeNights}n)`, 'Property Manager', 'verified');
  };

  const submitPublicEnquiry: PropertyContextValue['submitPublicEnquiry'] = ({
    guestName,
    phone,
    email,
    dates,
    roomCategory,
  }) => {
    const timeLabel = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    const threadId = `oyo-enq-${Date.now()}`;
    const summaryText = `OYO #90631 Listing Enquiry (${dates} · ${roomCategory}) from ${guestName} (+1 ${phone}${email ? ` · ${email}` : ''}).`;
    const newThread: MessageThread = {
      id: threadId,
      title: `OYO Enquiry · ${guestName}`,
      subtitle: `oyorooms.com/us/90631 · ${timeLabel}`,
      tag: 'OYO Lead',
      tagClass: 'bg-light-secondary-container text-light-on-secondary-container',
      preview: `${roomCategory} · ${dates}`,
      unread: true,
      messages: [
        {
          from: 'guest',
          text: summaryText,
          time: timeLabel,
        },
      ],
    };
    setThreads(prev => [newThread, ...prev]);
    appendAudit('OYO #90631', `Direct booking enquiry received (${guestName}, ${roomCategory})`, 'Public Listing', 'verified');
  };

  return (
    <PropertyContext.Provider
      value={{
        activeRoute,
        navigate,
        oyoViewOnly,
        setOyoViewOnly,
        suites,
        hasCustomRoomList,
        updateSuiteStatus,
        addSuite,
        addGarageRooms50,
        importRoomList,
        shiftCheckins,
        shiftCheckouts,
        shiftTurned,
        hkTasks,
        assignHkStaff,
        autoAssignDirty,
        updateHkStatus,
        reservations,
        assignReservationSuite,
        folios,
        selectedFolioId,
        setSelectedFolioId,
        shiftCollected,
        shiftCardCollected,
        shiftCashCollected,
        processFolioPayment,
        releaseFolioHold,
        internalTransfers,
        moveGuest,
        tickets,
        clearTicket,
        addWorkOrder,
        threads,
        sendMessage,
        markThreadRead,
        auditEvents,
        auditPosted,
        postNightAudit,
        drawerClosed,
        closeDrawer,
        keycardDraft,
        setKeycardDraft,
        checkInPrefill,
        openCheckInWithPrefill,
        completeGuestCheckIn,
        submitPublicEnquiry,
      }}
    >
      {children}
    </PropertyContext.Provider>
  );
};

export function useProperty() {
  const ctx = useContext(PropertyContext);
  if (!ctx) throw new Error('useProperty must be used inside PropertyProvider');
  return ctx;
}
