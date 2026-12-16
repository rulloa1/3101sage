import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Sidebar from './components/Sidebar';
import TopBar from './components/TopBar';
import FrontDeskConsole from './components/FrontDeskConsole';
import HousekeepingView from './components/HousekeepingView';
import AuditView from './components/AuditView';
import RightRail from './components/RightRail';
import ShiftSummaryModal from './components/ShiftSummaryModal';
import EarlyCheckinModal from './components/EarlyCheckinModal';
import HousekeepingQcModal from './components/HousekeepingQcModal';
import KeycardSleeveModal from './components/KeycardSleeveModal';
import EditRoomModal from './components/EditRoomModal';
import RoomListModal from './components/RoomListModal';
import ExecutiveMemoModal from './components/ExecutiveMemoModal';
import AddRoomModal from './components/AddRoomModal';
import CheckInModal from './components/CheckInModal';
import DeskCopilotView from './components/DeskCopilotView';
import DeskAssistantView from './components/DeskAssistantView';
import { quoteStay, walkInReservationFields } from './services/checkInService';
import { propertyOf, createOyoGarageRooms, createSageSuites, addMissingRooms, countByProperty } from './constants/properties';
import { transferGuest } from './services/transferService';
import { fetchGuestPortal, guestPortalRooms, guestPortalSeen, markGuestPortalSeen, moveGuestPortal, sendGuestPortalMessage } from './services/guestPortalService';
import MoveGuestModal from './components/MoveGuestModal';
import DeviceSetupModal from './components/DeviceSetupModal';
import CashLedgerView from './components/CashLedgerView';
import FolioEntryModal from './components/FolioEntryModal';
import TenantStatementModal from './components/TenantStatementModal';
import ReservationsView from './components/ReservationsView';
import ReservationModal from './components/ReservationModal';
import HousekeepingRequestFlyers from './components/HousekeepingRequestFlyers';
import WhatsAppView from './components/WhatsAppView';
import MaintenanceView from './components/MaintenanceView';
import PropertyMapModal from './components/PropertyMapModal';
import ReportsView from './components/ReportsView';
import OpsPlanView from './components/OpsPlanView';
import { loadTickets, saveTickets, openTicket, openOrDispatchForRoom, markDispatched, resolveTicket } from './services/maintenanceService';
import { loadDeposits, saveDeposits, recordDeposit } from './services/depositService';
import StaffKeyModal from './components/StaffKeyModal';
import {
    fetchConversations as fetchWhatsAppConversations,
    fetchMessages as fetchWhatsAppMessages,
    fetchWhatsAppReservations,
    sendWhatsAppMessage,
    tagConversation as tagWhatsAppConversation,
    isWhatsAppConfigured,
    getStaffKey as getWhatsAppStaffKey,
    setStaffKey as setWhatsAppStaffKey,
    WhatsAppAuthError
} from './services/whatsappService';
import { fetchVoiceReservations, isVoiceConfigured } from './services/voiceAgentService';
import {
    buildStatement,
    dropEnvelopes,
    getFolio,
    loadLedger,
    openEnvelope,
    recordCharge,
    recordPayment,
    saveLedger
} from './services/folioService';
import {
    cancelReservation,
    checkInReservation,
    checkOutReservation,
    createReservation,
    findOpenReservationForRoom,
    loadReservations,
    mergeAgentReservations,
    saveReservations,
    updateReservation,
    updateKeyRequest,
    validateReservation
} from './services/reservationService';
import Toast from './components/Toast';
import { createDemoRooms } from './constants/demoBoard';

import { getStatusConfig, i18n } from './constants/i18n';
import {
    INVENTORY_SCHEMA,
    INVENTORY_STORAGE_KEY,
    inventoryMeta,
    isRoomArray,
    readInventory,
    writeInventory,
    mergeImportedRooms
} from './constants/inventory';
import { syncService, myClientId } from './services/syncService';
import { onStaffKeyChange } from './services/staffKey';
import { fetchSignIns } from './services/arrivalSignInService';
import { ARRIVAL_WORKER_URL } from './constants/arrival';
import { playChime } from './services/soundService';
import backdropPhoto from './assets/sage-entrance.jpg';
import { loadCheckoutLog, appendCheckout, saveCheckoutLog, loadCheckoutClearedAt, saveCheckoutClearedAt } from './services/checkoutService';
import {
    mergeInventory,
    applyLocalRoomChanges,
    shouldApplyRoomUpdate,
    mergeLedger,
    sameLedger,
    mergeCheckoutLog
} from './services/mergeService';

function selectTodayFees(history) {
    const todayStr = new Date().toDateString();
    return history.filter(item => new Date(item.timestamp).toDateString() === todayStr);
}

function sumTodayFees(history) {
    return selectTodayFees(history).reduce((sum, item) => sum + (Number(item.fee) || 0), 0);
}

function readEarlyFees() {
    try {
        const history = JSON.parse(localStorage.getItem('sage_early_fees') || '[]');
        return Array.isArray(history) ? history : [];
    } catch (e) {
        return [];
    }
}

export default function App() {
    // 1. STATE INITIALIZATION
    // One record carries the rooms plus their provenance ('empty' | 'imported'),
    // so the UI can never show invented suite numbers as if they were the owner's.
    const [inventory, setInventory] = useState(readInventory);
    const rooms = inventory.rooms;

    const [currentFloor, setCurrentFloor] = useState('ALL');
    const [currentWing, setCurrentWing] = useState('ALL');
    // Which property the desk is looking at: ALL, 'sage' (suites 1–32) or
    // 'oyo' (garage rooms 101–510). Kept per device; it is a view, not data.
    const [currentProperty, setCurrentPropertyState] = useState(() => {
        try {
            const saved = localStorage.getItem('sage_property_view');
            return saved === 'sage' || saved === 'oyo' ? saved : 'ALL';
        } catch (e) { return 'ALL'; }
    });
    const setCurrentProperty = useCallback((value) => {
        setCurrentPropertyState(value);
        setCurrentFloor('ALL');
        setCurrentWing('ALL');
        try { localStorage.setItem('sage_property_view', value); } catch (e) {}
    }, []);
    const [currentStatusFilter, setCurrentStatusFilter] = useState('ALL');
    const [searchQuery, setSearchQuery] = useState('');
    const [activeView, setActiveView] = useState('desk');
    // Remember the desk's preferred view (table / cards / board) per browser.
    const [roomLayout, setRoomLayoutState] = useState(() => {
        try {
            const saved = localStorage.getItem('sage_room_layout');
            return ['table', 'cards', 'board'].includes(saved) ? saved : 'table';
        } catch {
            return 'table';
        }
    });
    const setRoomLayout = (value) => {
        setRoomLayoutState(value);
        try { localStorage.setItem('sage_room_layout', value); } catch { /* storage blocked */ }
    };
    const [currentLang, setCurrentLang] = useState('en');

    const [cloudStatus, setCloudStatus] = useState({ connected: false, label: 'Connecting...', needsKey: false });
    const [isStaffKeyOpen, setIsStaffKeyOpen] = useState(false);
    const [isDeviceSetupOpen, setIsDeviceSetupOpen] = useState(false);
    const closeDeviceSetup = useCallback(() => setIsDeviceSetupOpen(false), []);
    const [toast, setToast] = useState({ visible: false, message: '', icon: '' });

    // Modals
    const [isShiftReportOpen, setIsShiftReportOpen] = useState(false);
    const [isEarlyCheckinOpen, setIsEarlyCheckinOpen] = useState(false);
    const [isKeycardSleeveOpen, setIsKeycardSleeveOpen] = useState(false);
    const [isRoomListOpen, setIsRoomListOpen] = useState(false);
    const [isMemoModalOpen, setIsMemoModalOpen] = useState(false);
    const [isAddRoomOpen, setIsAddRoomOpen] = useState(false);
    const [checkInDraft, setCheckInDraft] = useState({ open: false, roomId: null });
    const [isFlyersOpen, setIsFlyersOpen] = useState(false);
    const [isPropertyMapOpen, setIsPropertyMapOpen] = useState(false);
    const [qcModalRoomId, setQcModalRoomId] = useState(null);
    const [editModalRoomId, setEditModalRoomId] = useState(null);
    const [folioDraft, setFolioDraft] = useState({ open: false, mode: 'charge', roomId: null });
    const [statementRoomId, setStatementRoomId] = useState(null);

    // Today's early check-in fees, kept as records (not just a total) so the
    // shift report can itemise the revenue that was actually collected.
    const [earlyFees, setEarlyFees] = useState(readEarlyFees);
    const todayEarlyFees = selectTodayFees(earlyFees);
    const todayEarlyTotal = sumTodayFees(earlyFees);

    // Latest-value refs so the sync listeners never need to be rebuilt
    // (rebuilding them used to reconnect the cloud socket on every room change).
    const inventoryRef = useRef(inventory);
    const roomsRef = useRef(rooms);
    const ledgerRef = useRef(null);
    const langRef = useRef(currentLang);
    inventoryRef.current = inventory;
    roomsRef.current = rooms;
    // The room list as last drawn: actions build their edits from it, and
    // persistRooms compares against it to see which rooms an action changed.
    const renderedRoomsRef = useRef(rooms);
    renderedRoomsRef.current = rooms;
    langRef.current = currentLang;
    const dict = i18n[currentLang] || i18n.en;

    // Checkout log
    const [checkoutLog, setCheckoutLog] = useState(() => loadCheckoutLog());
    const checkoutLogRef = useRef(checkoutLog);
    checkoutLogRef.current = checkoutLog;
    const checkoutClearedAtRef = useRef(loadCheckoutClearedAt());

    // Merge another device's checkout log into ours (see services/mergeService.js).
    const mergeIncomingCheckoutLog = (incomingLog, incomingClearedAt) => {
        const merged = mergeCheckoutLog(checkoutLogRef.current, checkoutClearedAtRef.current, incomingLog, incomingClearedAt);
        checkoutClearedAtRef.current = merged.clearedAt;
        saveCheckoutClearedAt(merged.clearedAt);
        saveCheckoutLog(merged.log);
        checkoutLogRef.current = merged.log;
        setCheckoutLog(merged.log);
    };

    // This device's full state, sent when it (re)connects and in answer to
    // another device's SYNC_REQUEST. Receivers merge it rather than replace.
    const publishSnapshot = () => {
        syncService.publish({ type: 'FULL_SYNC', rooms: roomsRef.current, meta: inventoryMeta(inventoryRef.current) });
        if (ledgerRef.current) syncService.publish({ type: 'LEDGER_SYNC', ledger: ledgerRef.current });
        syncService.publish({ type: 'CHECKOUT_LOG_SYNC', log: checkoutLogRef.current, clearedAt: checkoutClearedAtRef.current });
    };
    const publishSnapshotRef = useRef(publishSnapshot);
    publishSnapshotRef.current = publishSnapshot;

    // Cash folios: dues, payments and the envelope holding each suite's cash.
    const [ledger, setLedger] = useState(loadLedger);
    ledgerRef.current = ledger;

    useEffect(() => {
        saveLedger(ledger);
    }, [ledger]);

    // Direct reservations: bookings the property controls itself, tagged by
    // source so a future OYO extranet sync can add/update 'oyo' entries
    // without ever touching what staff booked directly.
    const [reservations, setReservations] = useState(() => loadReservations());
    const reservationsRef = useRef(reservations);
    reservationsRef.current = reservations;
    const [reservationDraft, setReservationDraft] = useState({ open: false, reservation: null });

    useEffect(() => {
        saveReservations(reservations);
    }, [reservations]);

    // Maintenance tickets (reported -> dispatched -> fixed) and the bookkeeper's
    // bank deposits for reconciliation. Both stay on this device.
    const [tickets, setTickets] = useState(() => loadTickets());
    useEffect(() => { saveTickets(tickets); }, [tickets]);
    const [deposits, setDeposits] = useState(() => loadDeposits());
    useEffect(() => { saveDeposits(deposits); }, [deposits]);
    // Backfill bookings an AI agent (phone or WhatsApp) took while this
    // device wasn't open — live ones already arrive via the
    // AGENT_RESERVATION_CREATED sync event above, this just catches up a
    // freshly loaded tab.
    useEffect(() => {
        const fetchers = [
            isVoiceConfigured() ? fetchVoiceReservations() : null,
            isWhatsAppConfigured() ? fetchWhatsAppReservations() : null
        ].filter(Boolean);
        if (!fetchers.length) return;

        Promise.allSettled(fetchers).then((results) => {
            const fetched = results
                .filter(r => r.status === 'fulfilled')
                .flatMap(r => r.value);
            if (!fetched.length) return;
            const next = mergeAgentReservations(reservationsRef.current, fetched);
            if (next !== reservationsRef.current) {
                reservationsRef.current = next;
                setReservations(next);
            }
        });
    }, []);

    // WhatsApp (real two-way, via the Cloudflare Worker + Twilio bridge —
    // see worker/README.md). The Worker is the source of truth; this is a
    // thin client-side cache so the active thread doesn't re-fetch on every
    // keystroke. A live WHATSAPP_UPDATED ping (content-free: keep phones, names
    // and text off the sync relay) triggers a refetch of
    // the conversation list and the open thread over the staff-key API.
    const whatsappConfigured = isWhatsAppConfigured();
    const [whatsappConversations, setWhatsappConversations] = useState([]);
    const [whatsappThreads, setWhatsappThreads] = useState({});
    const [whatsappActivePhone, setWhatsappActivePhone] = useState(null);
    const [whatsappError, setWhatsappError] = useState(null);
    const [whatsappLoading, setWhatsappLoading] = useState(false);
    // Staff access key for the Worker, entered once per device (never bundled).
    const [whatsappKey, setWhatsappKey] = useState(() => getWhatsAppStaffKey());
    const whatsappActivePhoneRef = useRef(null);
    whatsappActivePhoneRef.current = whatsappActivePhone;
    useEffect(() => onStaffKeyChange((key) => setWhatsappKey(key)), []);

    const whatsappErrorKind = (err, fallback) => (err instanceof WhatsAppAuthError ? 'auth' : fallback);

    const loadWhatsAppConversations = useCallback(() => {
        if (!whatsappConfigured || !whatsappKey) return;
        setWhatsappLoading(true);
        setWhatsappError(null);
        fetchWhatsAppConversations()
            .then(setWhatsappConversations)
            .catch((err) => setWhatsappError(whatsappErrorKind(err, 'load')))
            .finally(() => setWhatsappLoading(false));
    }, [whatsappConfigured, whatsappKey]);

    // Newest incoming message this device has already announced, so a
    // refetch only toasts what is actually new.
    const whatsappLastInAtRef = useRef(0);
    const whatsappRefreshTimerRef = useRef(null);
    const refreshWhatsAppFromPing = useCallback(() => {
        if (!whatsappConfigured || !getWhatsAppStaffKey()) return;
        // Pings can arrive in bursts (guest message, then the bot's reply);
        // one refetch covers them all.
        clearTimeout(whatsappRefreshTimerRef.current);
        whatsappRefreshTimerRef.current = setTimeout(async () => {
            let conversations;
            try {
                conversations = await fetchWhatsAppConversations();
            } catch (err) {
                setWhatsappError(whatsappErrorKind(err, 'load'));
                return;
            }
            if (!Array.isArray(conversations)) return;
            const active = whatsappActivePhoneRef.current;
            setWhatsappConversations(conversations.map(c => (c.phone === active ? { ...c, unread: false } : c)));

            const prevLastIn = whatsappLastInAtRef.current;
            const freshIn = conversations
                .filter(c => c.lastDirection === 'in' && Number(c.lastAt) > prevLastIn)
                .sort((a, b) => b.lastAt - a.lastAt);
            const newestIn = conversations.reduce((m, c) => (c.lastDirection === 'in' ? Math.max(m, Number(c.lastAt) || 0) : m), prevLastIn);
            whatsappLastInAtRef.current = newestIn;
            if (prevLastIn > 0 && freshIn.length) {
                const activeDict = i18n[langRef.current] || i18n.en;
                showToast(`${activeDict.waNewMessageToast}: ${freshIn[0].lastBody || ''}`.slice(0, 90), 'fa-brands fa-whatsapp text-emerald-400');
                playChime(698.46, 0.22);
            }

            if (active) {
                fetchWhatsAppMessages(active)
                    .then((messages) => setWhatsappThreads(prev => ({ ...prev, [active]: messages })))
                    .catch((err) => setWhatsappError(whatsappErrorKind(err, 'thread')));
            }
        }, 400);
        // showToast is declared further down but is stable ([] deps); it is only
        // read inside the timer, after this render has finished.
    }, [whatsappConfigured]);
    const refreshWhatsAppFromPingRef = useRef(refreshWhatsAppFromPing);
    refreshWhatsAppFromPingRef.current = refreshWhatsAppFromPing;

    // Seed the "already announced" mark from the first load, so opening the
    // dashboard doesn't toast old messages.
    useEffect(() => {
        if (whatsappLastInAtRef.current) return;
        whatsappLastInAtRef.current = whatsappConversations.reduce(
            (m, c) => (c.lastDirection === 'in' ? Math.max(m, Number(c.lastAt) || 0) : m), 0);
    }, [whatsappConversations]);

    const handleSaveWhatsAppKey = useCallback((key) => {
        setWhatsAppStaffKey(key);
        setWhatsappKey(key.trim());
        setWhatsappError(null);
        // The staff key also unlocks the room/ledger sync channel; the sync
        // service reconnects by itself when the key changes (onStaffKeyChange).
    }, []);

    const handleForgetWhatsAppKey = useCallback(() => {
        setWhatsAppStaffKey('');
        setWhatsappKey('');
        setWhatsappConversations([]);
        setWhatsappThreads({});
        setWhatsappActivePhone(null);
        setWhatsappError(null);
    }, []);

    const handleSelectWhatsAppConversation = useCallback((phone) => {
        setWhatsappActivePhone(phone);
        setWhatsappConversations(prev => prev.map(c => (c.phone === phone ? { ...c, unread: false } : c)));
        tagWhatsAppConversation(phone, { markRead: true }).catch(() => {});
        if (!whatsappThreads[phone]) {
            fetchWhatsAppMessages(phone)
                .then((messages) => setWhatsappThreads(prev => ({ ...prev, [phone]: messages })))
                .catch((err) => setWhatsappError(whatsappErrorKind(err, 'thread')));
        }
    }, [whatsappThreads]);

    const handleSendWhatsApp = useCallback(async (phone, body) => {
        let result;
        try {
            result = await sendWhatsAppMessage(phone, body);
        } catch (err) {
            if (err instanceof WhatsAppAuthError) {
                setWhatsappError('auth');
                return;
            }
            throw err;
        }
        setWhatsappThreads(prev => ({ ...prev, [phone]: [...(prev[phone] || []), result.message] }));
        setWhatsappConversations(prev => {
            const exists = prev.some(c => c.phone === phone);
            const touched = { phone, lastBody: body, lastAt: result.message.timestamp, lastDirection: 'out', unread: false };
            return exists
                ? prev.map(c => (c.phone === phone ? { ...c, ...touched } : c))
                : [{ ...touched, roomId: null, guestName: '' }, ...prev];
        });
    }, []);

    const handleLinkWhatsAppRoom = useCallback(async (phone, roomId) => {
        try {
            await tagWhatsAppConversation(phone, { roomId });
        } catch (err) {
            if (err instanceof WhatsAppAuthError) {
                setWhatsappError('auth');
                return;
            }
            throw err;
        }
        setWhatsappConversations(prev => prev.map(c => (c.phone === phone ? { ...c, roomId } : c)));
    }, []);

    // Staff can hand a thread back to the bot (or take it back off the bot)
    // without that being an implicit side effect of just linking a room.
    const handleToggleWhatsAppBot = useCallback(async (phone, botActive) => {
        try {
            await tagWhatsAppConversation(phone, { botActive });
        } catch (err) {
            if (err instanceof WhatsAppAuthError) {
                setWhatsappError('auth');
                return;
            }
            throw err;
        }
        setWhatsappConversations(prev => prev.map(c => (c.phone === phone ? { ...c, botActive } : c)));
    }, []);

    useEffect(() => {
        loadWhatsAppConversations();
    }, [loadWhatsAppConversations]);

    // Guest housekeeping requests (from the QR flyer page): kept as real
    // records with a timestamp, not just text buried in room notes, so stale
    // ones are visible — the same "waiting 46 days" blind spot a toast alone
    // would create.
    const [guestRequests, setGuestRequests] = useState(() => {
        try {
            const saved = JSON.parse(localStorage.getItem('sage_guest_requests') || '[]');
            return Array.isArray(saved) ? saved : [];
        } catch (e) {
            return [];
        }
    });
    const guestRequestsRef = useRef(guestRequests);
    guestRequestsRef.current = guestRequests;

    useEffect(() => {
        try {
            localStorage.setItem('sage_guest_requests', JSON.stringify(guestRequests));
        } catch (e) {}
    }, [guestRequests]);

    const openGuestRequests = useMemo(
        () => guestRequests.filter(r => !r.resolvedAt).sort((a, b) => a.requestTimestamp - b.requestTimestamp),
        [guestRequests]
    );

    // Guest dashboard chats the desk has issued, read with the staff key. Only
    // suites in the local registry are polled, so an empty property costs
    // nothing. New guest messages raise a board request and land in Messages.
    const [guestChats, setGuestChats] = useState({});
    const [activeGuestChatRoom, setActiveGuestChatRoom] = useState(null);

    // 2. TOAST HELPER
    const showToast = useCallback((message, icon = 'fa-circle-check text-emerald-400') => {
        setToast({ visible: true, message, icon });
        clearTimeout(window._reactToastTimer);
        window._reactToastTimer = setTimeout(() => {
            setToast({ visible: false, message: '', icon: '' });
        }, 2500);
    }, []);

    // Guest dashboard chats: poll the suites we know have a link, announce the
    // guest's new lines on the board, and keep the Messages inbox updated.
    useEffect(() => {
        if (!whatsappConfigured || !whatsappKey) return undefined;
        let stopped = false;

        const tick = async () => {
            const suites = guestPortalRooms();
            if (suites.length === 0) return;
            const updates = {};
            for (const room of suites) {
                if (stopped) return;
                const portal = await fetchGuestPortal(room);
                if (!portal) continue;
                updates[room] = portal;

                const seen = guestPortalSeen(room);
                if (seen === 0) {
                    // First sight of this suite: treat what is already there as
                    // history, so the board is not flooded with old guest lines.
                    const latest = portal.messages.reduce((max, m) => Math.max(max, Number(m.at) || 0), 0);
                    if (latest > 0) markGuestPortalSeen(room, latest);
                    continue;
                }
                const fresh = portal.messages.filter((m) => !m.staff && Number(m.at) > seen);
                if (fresh.length === 0) continue;
                markGuestPortalSeen(room, fresh[fresh.length - 1].at);

                fresh.forEach((message) => {
                    const id = `GC_${message.at}_${String(message.id || '').slice(0, 8)}`;
                    if (guestRequestsRef.current.some(r => r.id === id)) return;
                    setGuestRequests(prev => [...prev, {
                        id,
                        roomId: room,
                        label: 'Guest message',
                        note: message.body.slice(0, 160),
                        requestTimestamp: Number(message.at) || Date.now(),
                        resolvedAt: null
                    }]);
                });

                playChime(392.0, 0.3);
                playChime(493.88, 0.3);
                showToast(`Suite ${room}: ${String(fresh[fresh.length - 1].body).slice(0, 60)}`, 'fa-comment-dots text-amber-400');
            }
            if (!stopped && Object.keys(updates).length > 0) {
                setGuestChats(prev => ({ ...prev, ...updates }));
            }
        };

        tick();
        const timer = setInterval(tick, 60000);
        return () => { stopped = true; clearInterval(timer); };
    }, [whatsappConfigured, whatsappKey, showToast]);

    const replyToGuestChat = useCallback(async (room, body) => {
        const portal = guestChats[room] || await fetchGuestPortal(room);
        if (!portal) return false;
        const message = await sendGuestPortalMessage(room, portal.token, body);
        if (!message) return false;
        // Show the desk's own line immediately: the Worker's KV read can lag the
        // write, so a refetch right now would still return the old thread.
        setGuestChats(prev => {
            const current = prev[room] || portal;
            const messages = current.messages.some((m) => m.id === message.id)
                ? current.messages
                : [...current.messages, message];
            return { ...prev, [room]: { ...current, messages } };
        });
        markGuestPortalSeen(room, Number(message.at) || Date.now());
        return true;
    }, [guestChats]);

    // 3. PERSISTENCE (rooms + provenance written as one record)
    useEffect(() => {
        writeInventory(inventory);
    }, [inventory]);

    // Keep the document language in step with the UI toggle so screen readers
    // and browser translation announce Spanish content as Spanish.
    useEffect(() => {
        document.documentElement.lang = currentLang;
    }, [currentLang]);

    // Rooms this device changed get a fresh `updatedAt`, so on every other
    // device the newer version of each room wins. Returns the stamped list.
    const persistRooms = useCallback((newRooms, publish = true) => {
        const stamped = applyLocalRoomChanges(roomsRef.current, renderedRoomsRef.current, newRooms);
        roomsRef.current = stamped;
        setInventory(prev => ({ ...prev, rooms: stamped }));

        if (publish) {
            syncService.publish({
                type: 'FULL_SYNC',
                rooms: stamped,
                meta: inventoryMeta(inventoryRef.current)
            });
        }
        return stamped;
    }, []);

    const stampOf = (list, roomId) => (list.find(r => r.id === roomId) || {}).updatedAt;

    const addEarlyFee = useCallback((record) => {
        if (!record || !record.id) return;
        const history = readEarlyFees();
        if (history.some(item => item.id === record.id)) {
            setEarlyFees(history);
            return;
        }
        history.push(record);
        try {
            localStorage.setItem('sage_early_fees', JSON.stringify(history));
        } catch (e) {}
        setEarlyFees(history);
    }, []);

    // 4. REAL-TIME SYNC & WEBSOCKET SETUP (mount once)
    useEffect(() => {
        syncService.init();

        let wasConnected = false;
        const unsubscribeStatus = syncService.subscribeStatus((connected, label, info = {}) => {
            setCloudStatus({ connected, label, needsKey: Boolean(info.needsKey) });
            if (connected) setIsStaffKeyOpen(false);
            // On every (re)connect, send this device's state too, so changes
            // made while offline reach the others (they merge, not replace).
            if (connected && !wasConnected) publishSnapshotRef.current();
            wasConnected = connected;
        });

        const unsubscribeSync = syncService.subscribe((data) => {
            if (!data) return;

            if (data.type === 'SYNC_REQUEST') {
                // Reply with current snapshot without stale-closure risk
                publishSnapshotRef.current();
                return;
            }

            if (data.type === 'LEDGER_SYNC' && data.ledger && typeof data.ledger === 'object' && data.ledger.folios) {
                // Merge by entry id: cash taken on two devices at once all counts.
                const merged = mergeLedger(ledgerRef.current, data.ledger);
                if (!sameLedger(merged, ledgerRef.current)) {
                    ledgerRef.current = merged;
                    setLedger(merged);
                }
                return;
            }

            if (data.type === 'FULL_SYNC' && data.meta?.source === 'imported' && isRoomArray(data.rooms)) {
                // Room by room, the newer change wins; an import or reset from
                // another device (newer generation) replaces the list.
                const current = inventoryRef.current;
                const meta = {
                    source: 'imported',
                    importedAt: Number.isFinite(Number(data.meta.importedAt)) ? Number(data.meta.importedAt) : null,
                    fileName: typeof data.meta.fileName === 'string' ? data.meta.fileName.slice(0, 120) : null,
                    generation: Number(data.meta.generation) || 0
                };
                const next = mergeInventory(current, data.rooms, meta);
                if (next === current) return;
                inventoryRef.current = next;
                roomsRef.current = next.rooms;
                setInventory(next);
                showToast("Synced with property network!", "fa-tower-broadcast text-emerald-400");
                playChime(659.25, 0.25);
                return;
            }

            if (data.type === 'ROOM_UPDATE' && data.roomId) {
                // Ignore an update older than what this device already has.
                const localRoom = roomsRef.current.find(r => r.id === data.roomId);
                if (!shouldApplyRoomUpdate(localRoom, data)) return;
                setInventory(prev => ({
                    ...prev,
                    rooms: prev.rooms.map(r => {
                        if (r.id === data.roomId) {
                            return {
                                ...r,
                                status: data.status,
                                notes: data.notes !== undefined ? data.notes : r.notes,
                                cleaningStartedAt: data.cleaningStartedAt !== undefined ? data.cleaningStartedAt : r.cleaningStartedAt,
                                guestName: data.status === 'occupied'
                                    ? (data.guestName !== undefined ? data.guestName : r.guestName)
                                    : '',
                                updatedAt: Number(data.updatedAt) > 0 ? Number(data.updatedAt) : Date.now()
                            };
                        }
                        return r;
                    })
                }));

                const cfg = getStatusConfig(data.status, langRef.current);
                showToast(`Room ${data.roomId} updated to ${cfg.label}!`, cfg.icon + ' ' + (cfg.text));
                playChime(587.33, 0.2);
                return;
            }

            if (data.type === 'EARLY_FEE' && data.record) {
                addEarlyFee(data.record);
                showToast(`Early check-in logged for Room ${data.record.roomId}`, "fa-hand-holding-dollar text-emerald-400");
            }

            if (data.type === 'ARRIVAL_SIGNIN' && data.roomId) {
                // A guest scanned a room card: mark that suite signed in, so the
                // board shows it even when the WhatsApp draft on their phone was
                // never sent. `updatedAt` is stamped too, because rooms merge by
                // it — otherwise the next snapshot from a device that never saw
                // this sign-in would drop it again.
                const at = Number(data.signedInAt) > 0 ? Number(data.signedInAt) : Date.now();
                const now = Date.now();
                setInventory(prev => {
                    const nextRooms = prev.rooms.map(r => (
                        r.id === data.roomId ? { ...r, signedInAt: at, updatedAt: now } : r
                    ));
                    roomsRef.current = nextRooms;
                    return { ...prev, rooms: nextRooms };
                });

                const timeStr = new Date(at).toLocaleTimeString(langRef.current === 'es' ? 'es-US' : 'en-US', { hour: 'numeric', minute: '2-digit' });
                playChime(659.25, 0.22);
                showToast(`Suite ${data.roomId} signed in · ${timeStr}`, 'fa-door-open text-emerald-400');
                return;
            }

            if (data.type === 'GUEST_REQUEST' && data.roomId) {
                const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                const label = data.label || data.requestType || 'Guest request';
                const detail = data.note ? `${label}: ${data.note}` : label;

                setInventory(prev => ({
                    ...prev,
                    rooms: prev.rooms.map(r => {
                        if (r.id !== data.roomId) return r;
                        const tag = `Guest request — ${detail} (${timeStr})`;
                        return { ...r, notes: r.notes ? `${r.notes} | ${tag}` : tag };
                    })
                }));

                const id = data.id || `GR_${data.requestTimestamp || Date.now()}`;
                if (!guestRequestsRef.current.some(r => r.id === id)) {
                    setGuestRequests(prev => [...prev, {
                        id, roomId: data.roomId, label, note: data.note || '',
                        requestTimestamp: data.requestTimestamp || Date.now(), resolvedAt: null
                    }]);
                }

                playChime(392.0, 0.3);
                playChime(493.88, 0.3);
                showToast(`Room ${data.roomId}: ${detail}`, 'fa-bell text-amber-400');
                return;
            }

            if (data.type === 'GUEST_REQUEST_RESOLVED' && data.id) {
                setGuestRequests(prev => prev.map(r => (r.id === data.id ? { ...r, resolvedAt: data.resolvedAt || Date.now() } : r)));
                return;
            }

            if (data.type === 'CHECKOUT_LOG_SYNC' && Array.isArray(data.log)) {
                mergeIncomingCheckoutLog(data.log, data.clearedAt);
            }

            if (data.type === 'WHATSAPP_MESSAGE' && data.phone && data.message) {
                const { phone, message } = data;
                const isOpenThread = whatsappActivePhoneRef.current === phone;

                setWhatsappThreads(prev => (
                    // Skip a message this thread already has (a webhook retry, or the
                    // sender's own echo) so it isn't shown twice.
                    !prev[phone] || (message.id && prev[phone].some(m => m.id === message.id))
                        ? prev
                        : { ...prev, [phone]: [...prev[phone], message] }
                ));

                setWhatsappConversations(prev => {
                    const touched = {
                        phone,
                        lastBody: message.body,
                        lastAt: message.timestamp,
                        lastDirection: message.direction,
                        unread: message.direction === 'in' && !isOpenThread
                    };
                    const exists = prev.some(c => c.phone === phone);
                    return exists
                        ? prev.map(c => (c.phone === phone ? { ...c, ...touched } : c))
                        : [{ ...touched, roomId: null, guestName: data.profileName || '' }, ...prev];
                });

                if (message.direction === 'in') {
                    const activeDict = i18n[langRef.current] || i18n.en;
                    showToast(`${activeDict.waNewMessageToast}: ${message.body}`.slice(0, 90), 'fa-comment-dots text-emerald-400');
                    playChime(698.46, 0.22);
                }
            }

            if (data.type === 'AGENT_RESERVATION_CREATED' && data.reservation) {
                const incoming = data.reservation;
                if (!reservationsRef.current.some(r => r.id === incoming.id)) {
                    const next = [...reservationsRef.current, incoming];
                    reservationsRef.current = next;
                    setReservations(next);
                    const activeDict = i18n[langRef.current] || i18n.en;
                    const icon = incoming.channel === 'whatsapp' ? 'fa-comment-dots' : 'fa-phone-volume';
                    showToast(`${activeDict.resVoiceBookedToast}: ${incoming.guestName}`, `${icon} text-emerald-400`);
                    playChime(659.25, 0.25);
                }
            }
        });

        // Cross-window storage listener (the record key carries rooms + provenance)
        const handleStorage = (e) => {
            if (e.key === INVENTORY_STORAGE_KEY && e.newValue) {
                setInventory(readInventory());
            }
            if (e.key === 'sage_early_fees') {
                try {
                    const feesHistory = JSON.parse(e.newValue || '[]');
                    if (Array.isArray(feesHistory)) setEarlyFees(feesHistory);
                } catch (err) {}
            }
            if (e.key === 'sage_checkout_log' && e.newValue) {
                try {
                    setCheckoutLog(JSON.parse(e.newValue));
                } catch (err) {}
            }
        };
        window.addEventListener('storage', handleStorage);

        // Escape key to dismiss any open modal
        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                setIsShiftReportOpen(false);
                setIsEarlyCheckinOpen(false);
                setIsKeycardSleeveOpen(false);
                setIsRoomListOpen(false);
                setIsMemoModalOpen(false);
                setIsAddRoomOpen(false);
                setQcModalRoomId(null);
                setEditModalRoomId(null);
                setReservationDraft({ open: false, reservation: null });
                setIsFlyersOpen(false);
                setIsPropertyMapOpen(false);
            }
        };
        window.addEventListener('keydown', handleKeyDown);

        return () => {
            unsubscribeStatus();
            unsubscribeSync();
            window.removeEventListener('storage', handleStorage);
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [showToast, addEarlyFee]);

    // Re-render cleaning timers periodically
    const [, setTick] = useState(0);
    useEffect(() => {
        const interval = setInterval(() => {
            setTick(t => t + 1);
        }, 30000);
        return () => clearInterval(interval);
    }, []);

    // 5. ACTIONS
    const handleForceResync = () => {
        // Retry the connection only. The desk no longer stops at a staff-key
        // prompt; a device that has no key stays in local mode.
        showToast("Syncing with cloud network...", "fa-rotate text-indigo-400");
        // connectCloud triggers a SYNC_REQUEST in its onopen handler; publishing
        // here as well would send the snapshot twice.
        if (syncService.isConnected) {
            syncService.publish({
                type: 'FULL_SYNC',
                rooms: roomsRef.current,
                meta: inventoryMeta(inventoryRef.current),
                senderId: myClientId
            });
        } else {
            syncService.connectCloud();
        }
    };

    const handleToggleLanguage = () => {
        setCurrentLang(prev => (prev === 'en' ? 'es' : 'en'));
    };

    // ---- CASH LEDGER
    const applyLedger = (next, publish = true) => {
        setLedger(next);
        saveLedger(next);
        if (publish) syncService.publish({ type: 'LEDGER_SYNC', ledger: next });
    };

    const handlePostCharge = (roomId, entry) => {
        applyLedger(recordCharge(ledgerRef.current, roomId, entry));
        showToast(`$${entry.amount.toFixed(2)} due added to suite ${roomId}`, 'fa-file-invoice-dollar text-amber-400');
    };

    const handleRecordPayment = (roomId, entry) => {
        const next = recordPayment(ledgerRef.current, roomId, entry);
        applyLedger(next);
        playChime(659.25, 0.25);
        if (entry.method === 'cash') {
            const envelope = openEnvelope(next, roomId);
            showToast(
                `$${entry.amount.toFixed(2)} cash into ${envelope ? envelope.id : 'a new envelope'} · suite ${roomId}`,
                'fa-money-bill-wave text-emerald-400'
            );
        } else {
            showToast(`$${entry.amount.toFixed(2)} card payment recorded · suite ${roomId}`, 'fa-credit-card text-sky-400');
        }
    };

    const handleDropCash = () => {
        const result = dropEnvelopes(ledgerRef.current);
        if (result.count === 0) {
            showToast('No cash envelopes to drop', 'fa-money-bill-transfer text-fg-muted');
            return;
        }
        applyLedger(result.ledger);
        playChime(523.25, 0.2);
        showToast(
            `Dropped $${result.total.toFixed(2)} in ${result.count} envelope${result.count === 1 ? '' : 's'} — ${result.dropId}`,
            'fa-money-bill-transfer text-amber-400'
        );
    };

    // ---- RESERVATIONS (direct bookings, independent of OYO)
    const applyReservations = (next) => {
        reservationsRef.current = next;
        setReservations(next);
    };

    const handleKeyRequest = (id, etaMinutes) => {
        applyReservations(updateKeyRequest(reservationsRef.current, id, etaMinutes));
    };

    const closeCheckIn = useCallback(() => setCheckInDraft({ open: false, roomId: null }), []);

    const handleNewReservation = () => setReservationDraft({ open: true, reservation: null });
    const handleEditReservation = (reservation) => setReservationDraft({ open: true, reservation });
    const closeReservationModal = () => setReservationDraft({ open: false, reservation: null });

    const handleSubmitReservation = (fields) => {
        const editing = reservationDraft.reservation;
        const error = validateReservation(reservationsRef.current, fields, roomsRef.current, editing);
        if (error) return error;
        if (editing) {
            applyReservations(updateReservation(reservationsRef.current, editing.id, fields));
            showToast(`${dict.resUpdated} ${fields.guestName}`, 'fa-calendar-check text-brand-400');
        } else {
            applyReservations(createReservation(reservationsRef.current, fields));
            showToast(`${dict.resCreated} ${fields.guestName}`, 'fa-calendar-check text-emerald-400');
        }
        return null;
    };

    const handleCheckInReservation = (reservation) => {
        reservation = reservationsRef.current.find(entry => entry.id === reservation.id);
        if (!reservation || reservation.status !== 'upcoming') return;
        if (!reservation.roomId) {
            showToast(dict.resNeedsRoom, 'fa-triangle-exclamation text-amber-400');
            return;
        }
        const target = rooms.find(r => r.id === reservation.roomId);
        if (!target) {
            showToast(dict.resNeedsRoom, 'fa-triangle-exclamation text-amber-400');
            return;
        }
        if (target.status !== 'clean' || findOpenReservationForRoom(reservationsRef.current, target.id)) {
            showToast(dict.resRoomNotReady, 'fa-triangle-exclamation text-amber-400');
            return;
        }

        applyReservations(checkInReservation(reservationsRef.current, reservation.id));

        const updated = rooms.map(r => (
            r.id === reservation.roomId
                ? { ...r, status: 'occupied', cleaningStartedAt: null, signedInAt: null }
                : r
        ));
        persistRooms(updated, true);
        playChime(659.25, 0.3);
        showToast(`${reservation.guestName} ${dict.resCheckedIn} — ${dict.suiteLabel} ${reservation.roomId}`, 'fa-key text-emerald-400');
    };

    // QUICK CHECK-IN: a walk-in (or an arrival with no reservation on file)
    // becomes a checked-in reservation, the suite turns occupied, and the stay
    // is posted to the suite's folio so the desk knows what to collect.
    const handleQuickCheckIn = (details) => {
        const target = roomsRef.current.find(r => r.id === details.room.id);
        if (!target || target.status !== 'clean' || findOpenReservationForRoom(reservationsRef.current, target.id)) {
            return dict.resRoomNotReady;
        }
        const fields = walkInReservationFields(details);
        const error = validateReservation(reservationsRef.current, fields, roomsRef.current, null);
        if (error) return dict[error] || error;

        const created = createReservation(reservationsRef.current, fields);
        const newest = created.find(r => !reservationsRef.current.some(old => old.id === r.id));
        applyReservations(newest ? checkInReservation(created, newest.id) : created);

        const quote = quoteStay(details);
        if (details.payment !== 'prepaid' && quote.total > 0) {
            let next = recordCharge(ledgerRef.current, target.id, {
                label: quote.planLabel
                    ? `Room · ${quote.planLabel} (${quote.nights} nights)`
                    : `Room · ${quote.nights} night${quote.nights === 1 ? '' : 's'} × $${quote.rate.toFixed(2)}`,
                amount: quote.roomTotal,
                guest: fields.guestName
            });
            if (quote.tax > 0) {
                next = recordCharge(next, target.id, { label: 'Hotel occupancy tax (17%)', amount: quote.tax, guest: fields.guestName });
            }
            applyLedger(next);
        }

        // The suite itself carries the guest, so the front desk card names them
        // the moment they are checked in — no room editor, no waiting on the
        // reservation list to arrive from another device.
        persistRooms(roomsRef.current.map(r => (
            r.id === target.id
                ? { ...r, status: 'occupied', guestName: fields.guestName, cleaningStartedAt: null, signedInAt: null }
                : r
        )), true);
        playChime(659.25, 0.3);
        showToast(
            `${fields.guestName} ${dict.resCheckedIn} — ${dict.suiteLabel} ${target.id}${quote.dueAtDesk > 0 ? ` · $${quote.dueAtDesk.toFixed(2)} due` : ''}`,
            'fa-key text-emerald-400'
        );
        return null;
    };

    const handleCheckOutReservation = (reservation) => {
        reservation = reservationsRef.current.find(entry => entry.id === reservation.id);
        if (!reservation || reservation.status !== 'checked-in') return;
        if (reservation.roomId && roomsRef.current.some(room => room.id === reservation.roomId)) {
            handleCheckout(reservation.roomId, reservation.guestName);
        } else {
            applyReservations(checkOutReservation(reservationsRef.current, reservation.id));
            showToast(`${reservation.guestName} ${dict.resCheckedOut}`, 'fa-right-from-bracket text-blue-400');
        }
    };

    const handleResolveGuestRequest = (id) => {
        const resolvedAt = Date.now();
        setGuestRequests(prev => prev.map(r => (r.id === id ? { ...r, resolvedAt } : r)));
        syncService.publish({ type: 'GUEST_REQUEST_RESOLVED', id, resolvedAt });
    };

    const handleCancelReservation = (reservation) => {
        reservation = reservationsRef.current.find(entry => entry.id === reservation.id);
        if (!reservation || reservation.status !== 'upcoming') return;
        applyReservations(cancelReservation(reservationsRef.current, reservation.id));
        showToast(`${dict.resCancelled} ${reservation.guestName}`, 'fa-xmark text-rose-400');
    };

    // DURABLE SIGN-INS. The live event above only reaches a board that is
    // already open. The arrival Worker keeps the last sign-in per suite, so this
    // poll folds in what happened while nobody was watching — silently, because
    // opening the board should not chime for last night's arrivals.
    useEffect(() => {
        if (!ARRIVAL_WORKER_URL) return undefined;

        let cancelled = false;

        const poll = async () => {
            const signins = await fetchSignIns();
            if (cancelled || signins.length === 0) return;

            const latest = new Map(signins.map(({ room, at }) => [room, at]));
            setInventory(prev => {
                let changed = false;
                const nextRooms = prev.rooms.map(room => {
                    const at = latest.get(room.id);
                    const known = Number(room.signedInAt) || 0;
                    if (!at || at <= known) return room;
                    changed = true;
                    return { ...room, signedInAt: at, updatedAt: Math.max(at, Number(room.updatedAt) || 0) };
                });
                if (!changed) return prev;
                roomsRef.current = nextRooms;
                return { ...prev, rooms: nextRooms };
            });
        };

        poll();
        const timer = setInterval(poll, 30000);
        return () => {
            cancelled = true;
            clearInterval(timer);
        };
    }, []);

    const statementRoom = useMemo(
        () => rooms.find(room => room.id === statementRoomId) || null,
        [rooms, statementRoomId]
    );
    const guestStatement = useMemo(() => {
        if (!statementRoom) return null;
        const envelope = openEnvelope(ledger, statementRoom.id);
        return buildStatement({
            roomId: statementRoom.id,
            room: statementRoom,
            folio: getFolio(ledger, statementRoom.id),
            envelopeId: envelope ? envelope.id : null
        });
    }, [statementRoom, ledger]);

    const handleSetViewMode = (mode) => {
        setActiveView(mode);
        if (mode === 'housekeeping') {
            setCurrentFloor('ALL');
            setCurrentWing('ALL');
            setCurrentStatusFilter('ALL');
            setSearchQuery('');
        }
    };

    const handleStatusFilter = (status) => {
        setCurrentStatusFilter(prev => (status === 'ALL' || prev === status ? 'ALL' : status));
    };

    const handleWalkInMatch = () => {
        setActiveView('desk');
        setCurrentStatusFilter('clean');
    };

    const handleResetFilters = () => {
        setCurrentFloor('ALL');
        setCurrentWing('ALL');
        setCurrentStatusFilter('ALL');
        setSearchQuery('');
    };

    // An import or reset replaces the room list everywhere: a new generation
    // outranks every older list, whatever its per-room stamps say.
    const applyInventory = (incomingRecord) => {
        const record = { ...incomingRecord, generation: Date.now() };
        inventoryRef.current = record;
        roomsRef.current = record.rooms;
        setInventory(record);
        syncService.publish({
            type: 'FULL_SYNC',
            rooms: record.rooms,
            meta: inventoryMeta(record)
        });
        setQcModalRoomId(null);
        setEditModalRoomId(null);
        setCurrentFloor('ALL');
        setCurrentWing('ALL');
        setCurrentStatusFilter('ALL');
        setSearchQuery('');
    };

    const handleImportRoomList = (importedRooms, sourceName) => {
        // Suites already on the board keep their current status, timer, QR
        // sign-in, guest and desk notes; the file supplies the rest.
        const merged = mergeImportedRooms(roomsRef.current, importedRooms);
        const keptStatus = merged.filter((room, index) => room.status !== importedRooms[index].status).length;

        const record = {
            schema: INVENTORY_SCHEMA,
            source: 'imported',
            importedAt: Date.now(),
            fileName: sourceName,
            rooms: merged
        };
        applyInventory(record);
        setIsRoomListOpen(false);
        playChime(659.25, 0.25);
        showToast(
            `Loaded ${importedRooms.length} suites from ${sourceName}${keptStatus > 0 ? ` · ${keptStatus} kept their current status` : ''}`,
            'fa-file-import text-emerald-400'
        );
    };

    const handleAddRoom = (newRoom) => {
        const updated = [...rooms, newRoom].sort((a, b) => a.id - b.id);
        if (inventory.source === 'imported') {
            persistRooms(updated, true);
        } else {
            handleImportRoomList(updated, 'Front desk entry');
        }
        playChime(659.25, 0.25);
        showToast(`Room ${newRoom.id} added to inventory!`, 'fa-circle-plus text-amber-500');
    };

    // Adds the 50 OYO garage rooms (101–510) next to the Sage Rd suites without
    // touching any room already on the list. Safe to run twice.
    const oyoRoomsMissing = useMemo(() => addMissingRooms(rooms, createOyoGarageRooms()).added, [rooms]);
    const handleAddOyoRooms = () => {
        const { rooms: updated, added } = addMissingRooms(rooms, createOyoGarageRooms());
        if (!added) return;
        if (inventory.source === 'imported') {
            persistRooms(updated, true);
        } else {
            handleImportRoomList(updated, 'OYO garage rooms');
        }
        setIsRoomListOpen(false);
        playChime(659.25, 0.25);
        showToast(`Added ${added} OYO garage rooms (101–510)`, 'fa-circle-plus text-amber-500');
    };

    // Adds the 32 Sage Rd suites (1–32, in the desk's three sections 9–16,
    // 1–8, 17–32) ahead of the OYO rooms. Rooms already on the list are left
    // as they are. Safe to run twice.
    const sageRoomsMissing = useMemo(() => addMissingRooms(rooms, createSageSuites()).added, [rooms]);
    const handleAddSageRooms = () => {
        const { rooms: updated, added } = addMissingRooms(rooms, createSageSuites(), { prepend: true });
        if (!added) return;
        if (inventory.source === 'imported') {
            persistRooms(updated, true);
        } else {
            handleImportRoomList(updated, 'Sage Rd suites');
        }
        setIsRoomListOpen(false);
        playChime(659.25, 0.25);
        showToast(`Added ${added} Sage Rd suites (1–32)`, 'fa-circle-plus text-amber-500');
    };

    // Move Guest: the guest's dashboard access code and chat follow them to the
    // new suite, so the code keeps working and the old suite is cleared of it.
    const movePortalForGuest = useCallback(async (fromId, toId) => {
        const result = await moveGuestPortal(fromId, toId);
        if (!result) return; // no staff key on this device: nothing to move
        if (result.error) {
            showToast(result.error, 'fa-triangle-exclamation text-amber-400');
            return;
        }
        if (!result.moved) {
            setGuestChats(prev => {
                if (!(fromId in prev)) return prev;
                const next = { ...prev };
                delete next[fromId];
                return next;
            });
            return;
        }
        setGuestChats(prev => {
            const next = { ...prev };
            const portal = next[fromId];
            delete next[fromId];
            if (portal) {
                next[toId] = {
                    ...portal,
                    room: toId,
                    statement: portal.statement ? { ...portal.statement, room: toId } : portal.statement
                };
            }
            return next;
        });
        setActiveGuestChatRoom(current => (Number(current) === Number(fromId) ? Number(toId) : current));
        // A WhatsApp thread linked to the old suite moves with the guest, so
        // the suite still opens as one Messages thread.
        setWhatsappConversations(prev => prev.map(c => (
            Number(c.roomId) === Number(fromId) ? { ...c, roomId: Number(toId) } : c
        )));
        // Board alerts for the guest's chat move with the guest too.
        setGuestRequests(prev => prev.map(r => (
            !r.resolvedAt && r.roomId === Number(fromId) && typeof r.id === 'string' && r.id.startsWith('GC_')
                ? { ...r, roomId: Number(toId) }
                : r
        )));
        showToast(`Guest dashboard link and chat moved to suite ${toId}`, 'fa-comment-dots text-amber-400');
    }, [showToast]);

    // Room moves (either property, or across). Kept in 3101's own records:
    // the reservation's transfer history and both folios. Nothing goes to OYO.
    const [moveRoomId, setMoveRoomId] = useState(null);
    const closeMove = useCallback(() => setMoveRoomId(null), []);
    const handleMoveGuest = ({ fromId, toId, reason, note }) => {
        const out = transferGuest({
            rooms: roomsRef.current,
            reservations: reservationsRef.current,
            ledger: ledgerRef.current,
            fromId, toId, reason, note
        });
        if (out.error) return out;
        persistRooms(out.rooms, true);
        applyReservations(out.reservations);
        applyLedger(out.ledger);
        setMoveRoomId(null);
        setEditModalRoomId(null);
        playChime(659.25, 0.25);
        showToast(`${out.guest || 'Guest'} moved — room ${fromId} → ${toId}`, 'fa-right-left text-emerald-400');
        movePortalForGuest(fromId, toId);
        return out;
    };

    const handleChangeStatusDirect = (roomId, newStatus) => {
        const target = rooms.find(r => r.id === roomId);
        if (!target) return;

        let cleaningStartedAt = target.cleaningStartedAt;
        if (newStatus === 'cleaning') cleaningStartedAt = Date.now();
        if (newStatus === 'clean') {
            cleaningStartedAt = null;
            playChime(523.25, 0.2);
        }

        const updated = rooms.map(r => {
            if (r.id === roomId) {
                return {
                    ...r,
                    status: newStatus,
                    cleaningStartedAt,
                    signedInAt: null,
                    guestName: newStatus === 'occupied' ? r.guestName : ''
                };
            }
            return r;
        });

        const stamped = persistRooms(updated, false);

        syncService.publish({
            type: 'ROOM_UPDATE',
            roomId: target.id,
            status: newStatus,
            notes: target.notes,
            cleaningStartedAt,
            updatedAt: stampOf(stamped, target.id)
        });

        const cfg = getStatusConfig(newStatus, currentLang);
        showToast(`Room ${roomId} marked ${cfg.label}`);
    };

    // Modal Actions
    const handleSaveEdit = (roomId, newStatus, newNotes, contactChannel = null, newGuestName = null) => {
        const target = rooms.find(r => r.id === roomId);
        if (!target) return;

        let cleaningStartedAt = target.cleaningStartedAt;
        if (newStatus === 'cleaning' && target.status !== 'cleaning') cleaningStartedAt = Date.now();
        if (newStatus === 'clean') cleaningStartedAt = null;

        // A guest's name lives on the suite while it is occupied, so the desk
        // can say who is in the room without a reservation or a folio; it is
        // cleared as soon as the suite is no longer occupied.
        const guestName = newStatus === 'occupied'
            ? String(newGuestName ?? target.guestName ?? '').trim().slice(0, 80)
            : '';

        const updated = rooms.map(r => {
            if (r.id === roomId) {
                return { ...r, status: newStatus, notes: newNotes, cleaningStartedAt, guestName };
            }
            return r;
        });

        const stamped = persistRooms(updated, false);

        syncService.publish({
            type: 'ROOM_UPDATE',
            roomId,
            status: newStatus,
            notes: newNotes,
            cleaningStartedAt,
            guestName,
            updatedAt: stampOf(stamped, roomId)
        });

        if (contactChannel) {
            setTickets(prev => openOrDispatchForRoom(prev, { roomId, issue: newNotes, channel: contactChannel }));
            const message = currentLang === 'es'
                ? `Habitación ${roomId} en mantenimiento. Revisa y envía el mensaje.`
                : `Room ${roomId} marked Maintenance. Review and send the message.`;
            showToast(message, 'fa-screwdriver-wrench text-amber-400');
        } else {
            showToast(`Room ${roomId} updated!`, 'fa-floppy-disk text-indigo-400');
        }
    };

    const handleConfirmEarlyCheckin = (roomId, fee, guestName) => {
        const target = rooms.find(r => r.id === roomId);
        if (!target) {
            showToast("That room is no longer available", "fa-triangle-exclamation text-rose-400");
            return;
        }

        const feeRecord = {
            id: 'EF_' + Date.now() + '_' + roomId,
            roomId: target.id,
            fee,
            guest: guestName || "Early Guest Arrival",
            timestamp: Date.now()
        };

        addEarlyFee(feeRecord);
        syncService.publish({ type: 'EARLY_FEE', record: feeRecord });

        // The fee is cash the desk is now holding, so it has to reach the ledger:
        // posted as a charge and a matching cash payment it nets to zero on the
        // folio (it must not pay down rent) while showing up in the drawer and in
        // the shift report's cash total.
        const feeGuest = guestName || 'Early Guest Arrival';
        const withFeeCharge = recordCharge(ledgerRef.current, target.id, {
            label: 'Early check-in',
            amount: fee,
            guest: feeGuest
        });
        applyLedger(recordPayment(withFeeCharge, target.id, {
            method: 'cash',
            amount: fee,
            guest: feeGuest,
            note: 'Early check-in fee',
            source: 'early-checkin'
        }));

        const updated = rooms.map(r => {
            if (r.id === roomId) {
                return {
                    ...r,
                    status: 'occupied',
                    notes: `Early Check-in ($${fee}) - ${guestName || "Early Arrival"}`,
                    cleaningStartedAt: null
                };
            }
            return r;
        });

        persistRooms(updated, true);
        playChime(659.25, 0.3);
        showToast(`Collected $${fee} early fee! Room ${roomId} occupied.`, "fa-hand-holding-dollar text-emerald-400");
    };

    const handleConfirmQc = (roomId) => {
        const target = rooms.find(r => r.id === roomId);
        if (!target) return;

        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        const updatedNotes = target.notes ? `${target.notes} | QC Passed (${timeStr})` : `QC Passed (${timeStr})`;

        const updated = rooms.map(r => {
            if (r.id === roomId) {
                return {
                    ...r,
                    status: 'clean',
                    notes: updatedNotes,
                    cleaningStartedAt: null,
                    signedInAt: null
                };
            }
            return r;
        });

        persistRooms(updated, true);
        playChime(659.25, 0.25);
        showToast(`Room ${roomId} certified Clean & Ready (3.7★ QC Passed)`, "fa-circle-check text-emerald-400");
    };

    const handleCheckout = (roomId, guestName) => {
        const target = roomsRef.current.find(r => r.id === roomId);
        if (target?.status !== 'occupied') {
            showToast(currentLang === 'es' ? 'La habitación ya no está ocupada.' : 'This room is no longer occupied.', 'fa-circle-info text-amber-400');
            return;
        }

        // A direct reservation checking out here IS that reservation ending —
        // close it too so staff never have to repeat the action in Reservations.
        const openReservation = findOpenReservationForRoom(reservationsRef.current, roomId);
        if (openReservation) {
            applyReservations(checkOutReservation(reservationsRef.current, openReservation.id));
        }

        // Log the checkout
        const entry = {
            id: 'CO_' + Date.now(),
            roomId: target.id,
            roomType: target.type,
            floor: target.floor,
            guestName: guestName || openReservation?.guestName || '',
            timestamp: Date.now()
        };
        const updatedLog = appendCheckout(entry);
        setCheckoutLog([...updatedLog]);

        // Keep room notes available for the housekeeping handoff.
        const updated = roomsRef.current.map(r => {
            if (r.id === roomId) {
                return { ...r, status: 'dirty', cleaningStartedAt: null, signedInAt: null, guestName: '' };
            }
            return r;
        });

        const stamped = persistRooms(updated, false);

        syncService.publish({
            type: 'ROOM_UPDATE',
            roomId: target.id,
            status: 'dirty',
            notes: target.notes,
            cleaningStartedAt: null,
            guestName: '',
            updatedAt: stampOf(stamped, target.id)
        });
        syncService.publish({
            type: 'CHECKOUT_LOG_SYNC',
            log: updatedLog,
            clearedAt: checkoutClearedAtRef.current
        });

        playChime(523.25, 0.2);
        showToast(
            `Room ${roomId} checked out${entry.guestName ? ` — ${entry.guestName}` : ''}. Queued for housekeeping.`,
            'fa-right-from-bracket text-blue-400'
        );
    };

    const handleClearCheckoutLog = () => {
        // Recorded as a time, so the clear reaches every device instead of
        // being undone by another device's older copy.
        const clearedAt = Date.now();
        checkoutClearedAtRef.current = clearedAt;
        saveCheckoutClearedAt(clearedAt);
        saveCheckoutLog([]);
        checkoutLogRef.current = [];
        setCheckoutLog([]);
        syncService.publish({ type: 'CHECKOUT_LOG_SYNC', log: [], clearedAt });
    };

    // 6. FILTER LOGIC
    const propertyCounts = useMemo(() => countByProperty(rooms), [rooms]);
    const activeProperty = currentProperty !== 'ALL' && propertyCounts[currentProperty] > 0 ? currentProperty : 'ALL';

    const propertyRooms = useMemo(
        () => (activeProperty === 'ALL' ? rooms : rooms.filter(r => propertyOf(r) === activeProperty)),
        [rooms, activeProperty]
    );

    const floors = useMemo(() => {
        const unique = [...new Set(propertyRooms.map(r => String(r.floor)))];
        return unique.sort((a, b) => Number(a) - Number(b));
    }, [propertyRooms]);

    const wings = useMemo(() => {
        return [...new Set(propertyRooms.map(r => r.wing).filter(Boolean))].sort();
    }, [propertyRooms]);

    const filteredRooms = useMemo(() => {
        return propertyRooms.filter(r => {
            const matchFloor = currentFloor === 'ALL' || String(r.floor) === String(currentFloor);
            const matchWing = currentWing === 'ALL' || r.wing === currentWing;
            const matchStatus = currentStatusFilter === 'ALL' ||
                (currentStatusFilter === 'maintenance' ? (r.status === 'maintenance' || r.status === 'dnd') : r.status === currentStatusFilter);
            const query = searchQuery.trim().toLowerCase();
            const matchSearch = !query ||
                String(r.id).includes(query) ||
                (r.notes && r.notes.toLowerCase().includes(query)) ||
                (r.wing && r.wing.toLowerCase().includes(query)) ||
                r.type.toLowerCase().includes(query);

            return matchFloor && matchWing && matchStatus && matchSearch;
        });
    }, [propertyRooms, currentFloor, currentWing, currentStatusFilter, searchQuery]);


    const maintenanceCount = useMemo(
        () => rooms.filter(r => r.status === 'maintenance' || r.status === 'dnd').length,
        [rooms]
    );

    const unreadMessages = useMemo(
        () => whatsappConversations.filter(c => c.unread).length,
        [whatsappConversations]
    );

    // ── FRONT DESK CONSOLE DATA ──────────────────────────────────────────
    // Until the owner's verified room list is imported the desk draws a sample
    // board (32 Sage Rd suites + 50 garage rooms) that is labelled as sample
    // data and read-only: every action asks for the real list first.
    // The sample board is state, not a constant: its desk actions work on
    // screen while nothing is written to the inventory, reservations, folios
    // or sync channel. A reload brings the untouched sample back.
    const [demoRoomList, setDemoRoomList] = useState(() => createDemoRooms());
    const deskDemo = inventory.source !== 'imported';
    const deskSourceRooms = deskDemo ? demoRoomList : rooms;
    const deskPropertyCounts = useMemo(() => countByProperty(deskSourceRooms), [deskSourceRooms]);
    const deskProperty = currentProperty !== 'ALL' && deskPropertyCounts[currentProperty] > 0 ? currentProperty : 'ALL';
    const deskRooms = useMemo(
        () => (deskProperty === 'ALL' ? deskSourceRooms : deskSourceRooms.filter(room => propertyOf(room) === deskProperty)),
        [deskSourceRooms, deskProperty]
    );
    const signedInToday = useMemo(() => {
        const today = new Date().toDateString();
        return rooms.filter(room => room.signedInAt && new Date(room.signedInAt).toDateString() === today).length;
    }, [rooms]);

    // ── SAMPLE BOARD ACTIONS ─────────────────────────────────────────────
    // These change the sample rooms in memory only: no inventory write, no
    // reservation, no folio, no sync. They are what the desk does, so the
    // sample board is worth working before the real room list arrives.
    const demoStatus = (roomId, newStatus) => {
        setDemoRoomList(prev => prev.map(room => (
            room.id !== roomId ? room : {
                ...room,
                status: newStatus,
                guestName: newStatus === 'occupied' ? room.guestName : '',
                cleaningStartedAt: newStatus === 'cleaning' ? Date.now() : null,
                signedInAt: null,
                updatedAt: Date.now()
            }
        )));
        const cfg = getStatusConfig(newStatus, currentLang);
        showToast(`Sample board · Suite ${roomId} marked ${cfg.label} — nothing saved`);
    };

    const demoCheckout = (roomId) => {
        const target = demoRoomList.find(r => r.id === roomId);
        if (!target || target.status !== 'occupied') {
            showToast('That suite is not occupied on the sample board.', 'fa-circle-info text-amber-400');
            return;
        }
        setDemoRoomList(prev => prev.map(room => (
            room.id === roomId
                ? { ...room, status: 'dirty', guestName: '', signedInAt: null, cleaningStartedAt: null, updatedAt: Date.now() }
                : room
        )));
        playChime(523.25, 0.2);
        showToast(
            `Sample board · Suite ${roomId} checked out${target.guestName ? ` — ${target.guestName}` : ''} — nothing saved`,
            'fa-right-from-bracket text-blue-400'
        );
    };

    const demoQuickCheckIn = (details) => {
        const target = demoRoomList.find(r => r.id === details.room.id);
        if (!target || target.status !== 'clean') return dict.resRoomNotReady;
        const guest = String(details.guestName || '').trim();
        if (guest.length < 2) return 'Enter the guest name to check in.';
        setDemoRoomList(prev => prev.map(room => (
            room.id === target.id
                ? { ...room, status: 'occupied', guestName: guest, signedInAt: null, cleaningStartedAt: null, updatedAt: Date.now() }
                : room
        )));
        playChime(659.25, 0.3);
        showToast(`Sample board · ${guest} checked in — suite ${target.id} — nothing saved`, 'fa-key text-emerald-400');
        return null;
    };

    const demoMove = ({ fromId, toId }) => {
        const from = demoRoomList.find(r => r.id === fromId);
        const to = demoRoomList.find(r => r.id === toId);
        if (!from || from.status !== 'occupied') return { error: 'Only an occupied suite can be moved.' };
        if (!to || to.status !== 'clean') return { error: 'Pick a clean suite to move into.' };

        const guest = from.guestName || '';
        setDemoRoomList(prev => prev.map(room => {
            if (room.id === fromId) {
                return { ...room, status: 'dirty', guestName: '', signedInAt: null, cleaningStartedAt: null, updatedAt: Date.now() };
            }
            if (room.id === toId) {
                return { ...room, status: 'occupied', guestName: guest, signedInAt: null, cleaningStartedAt: null, updatedAt: Date.now() };
            }
            return room;
        }));
        setMoveRoomId(null);
        setEditModalRoomId(null);
        playChime(659.25, 0.25);
        showToast(`Sample board · ${guest || 'Guest'} moved suite ${fromId} → ${toId} — nothing saved`, 'fa-right-left text-emerald-400');
        return { guest };
    };

    const demoSaveEdit = (roomId, newStatus, newNotes, contactChannel = null, newGuestName = null) => {
        setDemoRoomList(prev => prev.map(room => {
            if (room.id !== roomId) return room;
            const guestName = newStatus === 'occupied'
                ? String(newGuestName ?? room.guestName ?? '').trim().slice(0, 80)
                : '';
            return {
                ...room,
                status: newStatus,
                notes: newNotes,
                guestName,
                cleaningStartedAt: newStatus === 'cleaning'
                    ? (room.status === 'cleaning' ? room.cleaningStartedAt : Date.now())
                    : null,
                signedInAt: newStatus === 'occupied' ? room.signedInAt : null,
                updatedAt: Date.now()
            };
        }));
        showToast(`Sample board · Suite ${roomId} updated — nothing saved`, 'fa-floppy-disk text-indigo-400');
    };

    const demoQc = (roomId) => {
        setDemoRoomList(prev => prev.map(room => (
            room.id === roomId
                ? {
                    ...room,
                    status: 'clean',
                    notes: room.notes ? `${room.notes} | QC Passed` : 'QC Passed',
                    cleaningStartedAt: null,
                    signedInAt: null,
                    updatedAt: Date.now()
                }
                : room
        )));
        playChime(659.25, 0.25);
        showToast(`Sample board · Suite ${roomId} certified Clean & Ready — nothing saved`, 'fa-circle-check text-emerald-400');
    };

    const demoEarlyCheckIn = (roomId, fee, guestName) => {
        const guest = String(guestName || '').trim();
        setDemoRoomList(prev => prev.map(room => (
            room.id === roomId
                ? { ...room, status: 'occupied', guestName: guest || room.guestName || '', signedInAt: null, cleaningStartedAt: null, updatedAt: Date.now() }
                : room
        )));
        playChime(659.25, 0.25);
        showToast(
            `Sample board · Early check-in $${fee}${guest ? ` — ${guest}` : ''} · suite ${roomId} — nothing saved`,
            'fa-clock text-emerald-400'
        );
    };

    const demoAddRoom = (newRoom) => {
        setDemoRoomList(prev => [...prev, { ...newRoom, updatedAt: Date.now() }].sort((a, b) => a.id - b.id));
        showToast(`Sample board · Suite ${newRoom.id} added on screen — nothing saved`, 'fa-circle-plus text-amber-500');
    };

    return (
        <div className="app-shell relative isolate flex min-h-screen bg-shell-950 font-sans text-fg-2 antialiased">
            {/* Faint, blurred photo of the property behind the whole shell. Panels
                stay opaque, so it only shows in the gaps and never under text. */}
            <div aria-hidden="true" className="app-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden">
                <img src={backdropPhoto} alt="" decoding="async" className="h-full w-full scale-110 object-cover blur-md" />
            </div>
            {/* Keyboard users skip the shell chrome */}
            <a
                href="#main-content"
                className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:font-bold focus:text-slate-900 focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-brand-500"
            >
                Skip to rooms
            </a>

            <Sidebar
                activeView={activeView}
                setActiveView={handleSetViewMode}
                dict={dict}
                maintenanceCount={maintenanceCount}
                onOpenPropertyMap={() => setIsPropertyMapOpen(true)}
                cloudStatus={cloudStatus}
                onOpenEarlyCheckin={() => setIsEarlyCheckinOpen(true)}
                onOpenKeycardSleeve={() => setIsKeycardSleeveOpen(true)}
                onOpenShiftReport={() => setIsShiftReportOpen(true)}
                onOpenRoomList={() => setIsRoomListOpen(true)}
                onOpenFlyers={() => setIsFlyersOpen(true)}
                onOpenDeviceSetup={whatsappConfigured ? () => setIsDeviceSetupOpen(true) : undefined}
                unreadMessages={unreadMessages}
            />

            <div className="flex min-w-0 flex-1 flex-col">
                <TopBar
                    activeView={activeView}
                    setActiveView={handleSetViewMode}
                    dict={dict}
                    currentLang={currentLang}
                    toggleLanguage={handleToggleLanguage}
                    cloudStatus={cloudStatus}
                    forceCloudResync={handleForceResync}
                    onOpenRoomList={() => setIsRoomListOpen(true)}
                    maintenanceCount={maintenanceCount}
                    unreadMessages={unreadMessages}
                />

                <div className="mx-auto flex w-full max-w-[1600px] flex-1 items-start gap-4 px-3 py-3.5 sm:px-4 xl:px-5">
                    <div className="min-w-0 flex-1 space-y-3.5">
                        {/* MAIN CONTENT AREA */}
                        <main id="main-content" tabIndex={-1} className="outline-none">
                            {activeView === 'desk' && (
                                <FrontDeskConsole
                                    rooms={deskRooms}
                                    property={deskProperty}
                                    propertyCounts={deskPropertyCounts}
                                    onPropertyChange={setCurrentProperty}
                                    demo={deskDemo}
                                    cloudStatus={cloudStatus}
                                    reservations={reservations}
                                    ledger={ledger}
                                    checkoutLog={checkoutLog}
                                    signedIn={signedInToday}
                                    onOpenRoomList={() => setIsRoomListOpen(true)}
                                    onOpenAddRoom={() => setIsAddRoomOpen(true)}
                                    onOpenCheckIn={() => setCheckInDraft({ open: true, roomId: null })}
                                    onCheckInRoom={(roomId) => setCheckInDraft({ open: true, roomId })}
                                    onMoveGuest={(roomId) => setMoveRoomId(roomId)}
                                    onOpenEdit={(roomId) => setEditModalRoomId(roomId)}
                                    onOpenQc={(roomId) => setQcModalRoomId(roomId)}
                                    onChangeStatus={(roomId, status) => (deskDemo ? demoStatus(roomId, status) : handleChangeStatusDirect(roomId, status))}
                                    onCheckout={(roomId, guestName) => (deskDemo ? demoCheckout(roomId) : handleCheckout(roomId, guestName))}
                                    onOpenPropertyMap={() => setIsPropertyMapOpen(true)}
                                    openGuestRequests={openGuestRequests}
                                    onResolveGuestRequest={handleResolveGuestRequest}
                                />
                            )}

                            {activeView === 'plan' && (
                                <OpsPlanView
                                    rooms={deskSourceRooms}
                                    reservations={reservations}
                                    ledger={ledger}
                                    tickets={tickets}
                                    currentLang={currentLang}
                                    onChangeStatus={(roomId, status) => (deskDemo ? demoStatus(roomId, status) : handleChangeStatusDirect(roomId, status))}
                                    onOpenEdit={(roomId) => setEditModalRoomId(roomId)}
                                    onGoTo={setActiveView}
                                    showToast={showToast}
                                />
                            )}

                            {activeView === 'housekeeping' && (
                                <HousekeepingView
                                    rooms={rooms}
                                    currentLang={currentLang}
                                    onChangeStatus={handleChangeStatusDirect}
                                    onOpenQc={(id) => setQcModalRoomId(id)}
                                    onOpenEdit={(id) => setEditModalRoomId(id)}
                                    onCheckout={handleCheckout}
                                    checkoutLog={checkoutLog}
                                />
                            )}

                            {activeView === 'audit' && (
                                <AuditView onOpenMemo={() => setIsMemoModalOpen(true)} />
                            )}

                            {activeView === 'reservations' && (
                                <ReservationsView
                                    rooms={rooms}
                                    reservations={reservations}
                                    dict={dict}
                                    onNew={handleNewReservation}
                                    onEdit={handleEditReservation}
                                    onCheckIn={handleCheckInReservation}
                                    onKeyRequest={handleKeyRequest}
                                    onCheckOut={handleCheckOutReservation}
                                    onCancel={handleCancelReservation}
                                />
                            )}

                            {activeView === 'messages' && (
                                <WhatsAppView
                                    dict={dict}
                                    rooms={deskSourceRooms}
                                    guestChats={guestChats}
                                    activeGuestChatRoom={activeGuestChatRoom}
                                    onSelectGuestChat={(room) => {
                                        setActiveGuestChatRoom(room);
                                        if (room) {
                                            // A suite thread opens on the dashboard chat; the
                                            // view then selects the linked WhatsApp number too.
                                            setWhatsappActivePhone(null);
                                            markGuestPortalSeen(room, guestChats[room]?.messages?.reduce((max, m) => Math.max(max, Number(m.at) || 0), 0) || 0);
                                        }
                                    }}
                                    onReplyGuestChat={replyToGuestChat}
                                    configured={whatsappConfigured}
                                    needsKey={!whatsappKey || whatsappError === 'auth'}
                                    keyRejected={Boolean(whatsappKey) && whatsappError === 'auth'}
                                    onSaveKey={handleSaveWhatsAppKey}
                                    onForgetKey={handleForgetWhatsAppKey}
                                    conversations={whatsappConversations}
                                    onToggleBot={handleToggleWhatsAppBot}
                                    activePhone={whatsappActivePhone}
                                    thread={whatsappThreads[whatsappActivePhone]}
                                    loading={whatsappLoading}
                                    error={whatsappError}
                                    onSelectConversation={handleSelectWhatsAppConversation}
                                    onSend={handleSendWhatsApp}
                                    onLinkRoom={handleLinkWhatsAppRoom}
                                    onRetry={loadWhatsAppConversations}
                                />
                            )}

                            {activeView === 'maintenance' && (
                                <MaintenanceView
                                    rooms={rooms}
                                    tickets={tickets}
                                    onOpen={(fields) => {
                                        setTickets(prev => openTicket(prev, fields));
                                        showToast('Repair logged', 'fa-screwdriver-wrench text-amber-400');
                                    }}
                                    onDispatch={(id) => setTickets(prev => markDispatched(prev, id))}
                                    onResolve={(id, fields) => {
                                        setTickets(prev => resolveTicket(prev, id, fields));
                                        showToast('Repair marked fixed');
                                    }}
                                />
                            )}

                            {activeView === 'reports' && (
                                <ReportsView
                                    reservations={reservations}
                                    ledger={ledger}
                                    deposits={deposits}
                                    onRecordDeposit={(kind, key, amount, ref) => {
                                        setDeposits(prev => recordDeposit(prev, kind, key, { amount, ref }));
                                        showToast('Deposit saved');
                                    }}
                                />
                            )}

                            {activeView === 'ledger' && (
                                <CashLedgerView
                                    rooms={rooms}
                                    ledger={ledger}
                                    onAddCharge={(roomId) => setFolioDraft({ open: true, mode: 'charge', roomId })}
                                    onAddPayment={(roomId) => setFolioDraft({ open: true, mode: 'payment', roomId })}
                                    onOpenStatement={(roomId) => setStatementRoomId(roomId)}
                                    onDropCash={handleDropCash}
                                />
                            )}

                            <FolioEntryModal
                                isOpen={folioDraft.open}
                                mode={folioDraft.mode}
                                room={folioDraft.open ? rooms.find(room => room.id === folioDraft.roomId) || null : null}
                                folio={folioDraft.open ? getFolio(ledger, folioDraft.roomId) : null}
                                ledger={ledger}
                                onClose={() => setFolioDraft({ open: false, mode: 'charge', roomId: null })}
                                onSubmit={(entry) => {
                                    if (folioDraft.mode === 'payment') handleRecordPayment(folioDraft.roomId, entry);
                                    else handlePostCharge(folioDraft.roomId, entry);
                                }}
                            />

                            <TenantStatementModal
                                isOpen={Boolean(statementRoomId)}
                                statement={guestStatement}
                                portalStatement={statementRoom ? buildStatement({
                                    roomId: statementRoom.id,
                                    room: statementRoom,
                                    folio: getFolio(ledger, statementRoom.id),
                                    itemLimit: Infinity
                                }) : null}
                                room={statementRoom}
                                onClose={() => setStatementRoomId(null)}
                                showToast={showToast}
                            />

                            {activeView === 'assistant' && (
                                <DeskAssistantView
                                    rooms={deskSourceRooms}
                                    reservations={reservations}
                                    guestRequests={openGuestRequests}
                                    tickets={tickets}
                                    ledger={ledger}
                                    isSample={deskDemo}
                                    currentLang={currentLang}
                                    onCheckIn={deskDemo ? demoQuickCheckIn : handleQuickCheckIn}
                                    onOpenQc={(roomId) => setQcModalRoomId(roomId)}
                                    onChangeStatus={(roomId, status) => (deskDemo ? demoStatus(roomId, status) : handleChangeStatusDirect(roomId, status))}
                                    onLogRequest={(roomId, label) => {
                                        if (deskDemo) {
                                            showToast(`Sample board · Suite ${roomId}: ${label} — nothing saved`, 'fa-bell text-amber-400');
                                            return;
                                        }
                                        const now = Date.now();
                                        setGuestRequests(prev => [...prev, {
                                            id: `DA_${now}`, roomId, label, note: 'Logged at the desk',
                                            requestTimestamp: now, resolvedAt: null
                                        }]);
                                        showToast(`Suite ${roomId}: ${label}`, 'fa-bell text-amber-400');
                                    }}
                                    onOpenRepair={(roomId, issue) => {
                                        if (deskDemo) {
                                            showToast(`Sample board · Repair for suite ${roomId} — nothing saved`, 'fa-screwdriver-wrench text-amber-400');
                                            return;
                                        }
                                        setTickets(prev => openTicket(prev, { roomId, issue, priority: 'normal' }));
                                        showToast('Repair logged', 'fa-screwdriver-wrench text-amber-400');
                                    }}
                                    onOpenKeycardSleeve={() => setIsKeycardSleeveOpen(true)}
                                    onOpenStaffKey={() => setIsStaffKeyOpen(true)}
                                    showToast={showToast}
                                />
                            )}

                            {activeView === 'copilot' && (
                                <DeskCopilotView
                                    rooms={deskSourceRooms}
                                    reservations={reservations}
                                    currentLang={currentLang}
                                    onOpenStaffKey={() => setIsStaffKeyOpen(true)}
                                />
                            )}

                            <CheckInModal
                                isOpen={checkInDraft.open}
                                rooms={deskSourceRooms}
                                preselectRoomId={checkInDraft.roomId}
                                currentLang={currentLang}
                                dict={dict}
                                onClose={closeCheckIn}
                                onSubmit={deskDemo ? demoQuickCheckIn : handleQuickCheckIn}
                            />

                            <ReservationModal
                                isOpen={reservationDraft.open}
                                reservation={reservationDraft.reservation}
                                rooms={rooms}
                                dict={dict}
                                onClose={closeReservationModal}
                                onSubmit={handleSubmitReservation}
                            />
                        </main>
                    </div>

                    {!['desk', 'plan', 'audit', 'housekeeping', 'messages', 'maintenance', 'reports', 'copilot'].includes(activeView) && (
                        <RightRail
                            dict={dict}
                            rooms={rooms}
                            hidden={activeView === 'assistant'}
                            checkoutLog={checkoutLog}
                            todayEarlyCount={todayEarlyFees.length}
                            todayEarlyTotal={todayEarlyTotal}
                            openGuestRequests={openGuestRequests}
                            onOpenEarlyCheckin={() => setIsEarlyCheckinOpen(true)}
                            onOpenKeycardSleeve={() => setIsKeycardSleeveOpen(true)}
                            onOpenShiftReport={() => setIsShiftReportOpen(true)}
                            onOpenAddRoom={() => setIsAddRoomOpen(true)}
                            onOpenFlyers={() => setIsFlyersOpen(true)}
                        onOpenDeviceSetup={whatsappConfigured ? () => setIsDeviceSetupOpen(true) : undefined}
                            onResolveGuestRequest={handleResolveGuestRequest}
                        />
                    )}
                </div>

                {/* FOOTER */}
                <footer className="border-t border-fg/[0.06] py-3 text-[10px] font-semibold uppercase tracking-[0.15em] text-fg-subtle">
                    <div className="mx-auto flex max-w-[1600px] flex-col items-center justify-between gap-1.5 px-4 sm:flex-row sm:px-5">
                        <span>RoomSync Pro &middot; Operational Suite &middot; 3101 Sage Rd</span>
                        <span className="flex items-center gap-2">
                            <span className={`h-1 w-1 rounded-full ${cloudStatus.connected ? 'bg-emerald-500' : 'bg-amber-500'}`}></span>
                            {cloudStatus.connected ? 'Multi-tab & cloud synced' : 'Local mode — reconnecting'}
                        </span>
                    </div>
                </footer>
            </div>

            {/* MODALS */}
            <ShiftSummaryModal
                isOpen={isShiftReportOpen}
                onClose={() => setIsShiftReportOpen(false)}
                rooms={rooms}
                inventory={inventory}
                checkoutLog={checkoutLog}
                todayEarlyFees={todayEarlyFees}
                ledger={ledger}
                onCopy={showToast}
            />

            <DeviceSetupModal
                isOpen={isDeviceSetupOpen}
                hasKey={Boolean(whatsappKey)}
                currentLang={currentLang}
                onClose={closeDeviceSetup}
                onNeedKey={() => { setIsDeviceSetupOpen(false); setIsStaffKeyOpen(true); }}
            />

            <StaffKeyModal
                isOpen={isStaffKeyOpen}
                dict={dict}
                rejected={cloudStatus.needsKey && cloudStatus.label === 'Staff key rejected'}
                onSave={handleSaveWhatsAppKey}
                onClose={() => setIsStaffKeyOpen(false)}
            />

            <ExecutiveMemoModal
                isOpen={isMemoModalOpen}
                onClose={() => setIsMemoModalOpen(false)}
            />

            <EarlyCheckinModal
                isOpen={isEarlyCheckinOpen}
                onClose={() => setIsEarlyCheckinOpen(false)}
                rooms={deskSourceRooms}
                onConfirm={deskDemo ? demoEarlyCheckIn : handleConfirmEarlyCheckin}
                todayEarlyTotal={todayEarlyTotal}
            />

            <HousekeepingQcModal
                isOpen={Boolean(qcModalRoomId)}
                roomId={qcModalRoomId}
                room={deskSourceRooms.find(r => r.id === qcModalRoomId)}
                onClose={() => setQcModalRoomId(null)}
                onConfirm={deskDemo ? demoQc : handleConfirmQc}
            />

            <KeycardSleeveModal
                isOpen={isKeycardSleeveOpen}
                onClose={() => setIsKeycardSleeveOpen(false)}
                rooms={deskSourceRooms}
                defaultRoomId={deskSourceRooms[0]?.id ?? 9}
            />

            <EditRoomModal
                isOpen={Boolean(editModalRoomId)}
                roomId={editModalRoomId}
                room={deskSourceRooms.find(r => r.id === editModalRoomId)}
                onClose={() => setEditModalRoomId(null)}
                onSave={deskDemo ? demoSaveEdit : handleSaveEdit}
                onMoveGuest={(id) => { setEditModalRoomId(null); setMoveRoomId(id); }}
                currentLang={currentLang}
            />

            <MoveGuestModal
                isOpen={moveRoomId != null}
                fromRoom={deskSourceRooms.find(r => r.id === moveRoomId)}
                rooms={deskSourceRooms}
                ledger={ledger}
                guestName={
                    (reservations.find(r => r.roomId === moveRoomId && r.status === 'checked-in')?.guestName)
                    || getFolio(ledger, moveRoomId).guest
                    || deskSourceRooms.find(r => r.id === moveRoomId)?.guestName
                    || ''
                }
                currentLang={currentLang}
                onClose={closeMove}
                onMove={deskDemo ? demoMove : handleMoveGuest}
            />

            <RoomListModal
                isOpen={isRoomListOpen}
                onClose={() => setIsRoomListOpen(false)}
                inventory={inventory}
                onImport={handleImportRoomList}
                oyoRoomsMissing={oyoRoomsMissing}
                onAddOyoRooms={handleAddOyoRooms}
                sageRoomsMissing={sageRoomsMissing}
                onAddSageRooms={handleAddSageRooms}
            />

            <PropertyMapModal
                isOpen={isPropertyMapOpen}
                onClose={() => setIsPropertyMapOpen(false)}
                rooms={deskSourceRooms}
                demo={deskDemo}
                onOpenRoom={(roomId) => setEditModalRoomId(roomId)}
            />

            <HousekeepingRequestFlyers
                isOpen={isFlyersOpen}
                onClose={() => setIsFlyersOpen(false)}
                rooms={deskSourceRooms}
                dict={dict}
            />

            <AddRoomModal
                isOpen={isAddRoomOpen}
                onClose={() => setIsAddRoomOpen(false)}
                onAddRoom={deskDemo ? demoAddRoom : handleAddRoom}
                existingRoomIds={deskSourceRooms.map(r => r.id)}
                existingFloors={deskSourceRooms.map(r => r.floor)}
            />

            {/* FLOATING TOAST NOTIFICATION */}
            <Toast toast={toast} />
        </div>
    );
}
