import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { useProperty } from './PropertyContext';
import { auth } from '../lib/firebase';
import type { CopilotMessage, CopilotModelId, CopilotPersona, CopilotRoleId } from '../types';

// Where the Desk Copilot's server lives. Left unset, the copilot calls /api/chat
// on the same site (AI Studio / Cloud Run run server.ts there). On static hosting
// such as GitHub Pages, set VITE_API_BASE_URL at build time to the URL of a
// running server.ts (e.g. its Cloud Run service). The Gemini key stays on that server.
const COPILOT_API_BASE = String(
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL) ?? ''
).trim().replace(/\/+$/, '');
const COPILOT_CHAT_URL = `${COPILOT_API_BASE}/api/chat`;
const COPILOT_NOT_CONNECTED_MESSAGE =
  "Desk Copilot isn't connected on this site yet. It needs its server running somewhere (set VITE_API_BASE_URL when building).";

export const COPILOT_PERSONAS: CopilotPersona[] = [
  {
    id: 'concierge',
    title: 'Front Desk Concierge',
    shortTitle: 'Concierge',
    subtitle: 'Arrivals, check-in policies, suite recommendations & guest support',
    icon: 'concierge',
    defaultModel: 'gemini-4-hydrogen',
    welcomeMessage:
      'Ready at the OYO #90631 Houston Galleria desk. Ask me about clean suites for walk-ins, check-in steps, deposit or tax math, or nearby Galleria recommendations for guests.',
    quickPrompts: [
      'Which clean suites are ready right now for a 2-night walk-in, with total after 17% tax?',
      'Outline the after-hours Door QR verification flow for Elena Martinez.',
      'What are our Wi-Fi credentials, checkout time, and deposit policy?',
    ],
  },
  {
    id: 'analyst',
    title: 'Shift & Night Audit Analyst',
    shortTitle: 'Night Audit',
    subtitle: 'Open folios, cash drawer totals, occupancy & shift handoff briefs',
    icon: 'analytics',
    defaultModel: 'gemini-4-hydrogen',
    welcomeMessage:
      'Connected to live OYO #90631 shift metrics, folios, and audit exceptions. Ask for a night audit readiness check, open balance breakdown, or shift handoff brief.',
    quickPrompts: [
      'Summarize open folio balances and flag what must be settled before posting Night Audit.',
      'Write a concise PM-to-Overnight shift handoff summary using live property numbers.',
      'Review our current exceptions across maintenance holds and unassigned arrivals.',
    ],
  },
  {
    id: 'dispatcher',
    title: 'Housekeeping & Maint Dispatcher',
    shortTitle: 'Dispatch',
    subtitle: 'Fast turnover triage, attendant balancing & maintenance hold routing',
    icon: 'cleaning_services',
    defaultModel: 'gemini-3.1-flash-lite',
    welcomeMessage:
      'Fast dispatch mode active. Ask me to sequence dirty suite turnovers, balance tasks across Maria G., Rosa L., and Elena R., or prioritize maintenance holds.',
    quickPrompts: [
      'Prioritize dirty suites right now—especially any tied to incoming arrivals.',
      'Suggest the best way to assign our unassigned dirty suites across Maria, Rosa, and Elena.',
      'Summarize active maintenance vs. DND holds and which ones need Engineering follow-up.',
    ],
  },
  {
    id: 'drafter',
    title: 'Guest Message Drafter',
    shortTitle: 'Reply Drafter',
    subtitle: 'Instant ready-to-send WhatsApp, SMS & Room QR chat replies',
    icon: 'chat_bubble_outline',
    defaultModel: 'gemini-3.1-flash-lite',
    welcomeMessage:
      'Ready to draft concise, hospitable replies for WhatsApp and Room QR chats. Tell me the guest situation or pick an active thread to draft a reply.',
    quickPrompts: [
      'Draft a warm door-arrival reply to Elena Martinez confirming Suite 9 and ID verification.',
      'Draft a reply to Suite 27 confirming their TX ID upload and early morning arrival steps.',
      'Write a polite message explaining the $50 refundable security deposit and 11 AM checkout.',
    ],
  },
];

function nowTimeLabel(): string {
  return new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

function makeInitialThreads(): Record<CopilotRoleId, CopilotMessage[]> {
  const map = {} as Record<CopilotRoleId, CopilotMessage[]>;
  for (const persona of COPILOT_PERSONAS) {
    map[persona.id] = [
      {
        id: `welcome-${persona.id}`,
        role: 'model',
        text: persona.welcomeMessage,
        time: '11:54 PM',
        model: persona.defaultModel,
      },
    ];
  }
  return map;
}

interface CopilotContextValue {
  activeRoleId: CopilotRoleId;
  activePersona: CopilotPersona;
  activeModel: CopilotModelId;
  setActiveModel: (model: CopilotModelId) => void;
  switchRole: (roleId: CopilotRoleId) => void;
  messages: CopilotMessage[];
  allThreads: Record<CopilotRoleId, CopilotMessage[]>;
  isStreaming: boolean;
  error: string | null;
  sendPrompt: (text: string) => Promise<void>;
  stopStreaming: () => void;
  clearActiveThread: () => void;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
}

const CopilotContext = createContext<CopilotContextValue | null>(null);

export const CopilotProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    suites,
    hkTasks,
    reservations,
    folios,
    tickets,
    threads,
    auditPosted,
    drawerClosed,
    shiftCollected,
    shiftCardCollected,
    shiftCashCollected,
    shiftCheckins,
    shiftCheckouts,
    shiftTurned,
  } = useProperty();

  const [activeRoleId, setActiveRoleId] = useState<CopilotRoleId>('concierge');
  const [activeModel, setActiveModel] = useState<CopilotModelId>('gemini-4-hydrogen');
  const [allThreads, setAllThreads] = useState<Record<CopilotRoleId, CopilotMessage[]>>(makeInitialThreads);
  const [isStreaming, setIsStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

  const activePersona = useMemo(
    () => COPILOT_PERSONAS.find(p => p.id === activeRoleId) ?? COPILOT_PERSONAS[0],
    [activeRoleId]
  );

  const buildPropertySnapshot = useCallback((): string => {
    const cleanSuites = suites.filter(s => s.status === 'clean');
    const occupiedSuites = suites.filter(s => s.status === 'occupied');
    const dirtySuites = suites.filter(s => s.status === 'dirty');
    const cleaningSuites = suites.filter(s => s.status === 'cleaning');
    const maintSuites = suites.filter(s => s.status === 'maint');

    const arrivals = reservations.filter(r => r.group === 'arrivals');
    const unassignedArrivals = arrivals.filter(r => r.suiteState === 'unassigned');

    const folioLines = folios.map(f => {
      const subtotal = f.nights * f.rate;
      const total = subtotal * 1.17;
      const due = Math.max(0, total - f.paid);
      return `Suite ${f.id} (${f.guest}, ${f.suiteType}): ${f.nights}n @ $${f.rate}/n = $${total.toFixed(2)} total, paid $${f.paid.toFixed(2)}, due $${due.toFixed(2)}, $50 hold ${f.hold ? 'active' : 'released'}`;
    });
    const openFolios = folioLines.filter(line => !line.includes('due $0.00'));

    const activeTickets = tickets.filter(t => !t.resolved);
    const hkQueue = hkTasks.filter(t => t.status !== 'clean');
    const unreadChats = threads.filter(t => t.unread);

    return [
      `Suites (${suites.length} total): ${cleanSuites.length} Clean [${cleanSuites.map(s => `#${s.id} ${s.type} $${s.rate}`).join(', ')}], ${occupiedSuites.length} Occupied, ${cleaningSuites.length} Cleaning [${cleaningSuites.map(s => `#${s.id}`).join(', ')}], ${dirtySuites.length} Dirty [${dirtySuites.map(s => `#${s.id}${s.note ? ` (${s.note})` : ''}`).join(', ')}], ${maintSuites.length} Maint/DND [${maintSuites.map(s => `#${s.id} (${s.note})`).join(', ')}].`,
      `Shift counters: ${shiftCheckins} check-ins, ${shiftCheckouts} check-outs, ${shiftTurned} rooms turned. Night Audit: ${auditPosted ? 'Posted' : 'Pending'}. Cash Drawer: ${drawerClosed ? 'Closed' : 'Open'}.`,
      `Collections: Total $${shiftCollected.toFixed(2)} (Cards $${shiftCardCollected.toFixed(2)}, Cash $${shiftCashCollected.toFixed(2)}).`,
      `Open Folios (${openFolios.length}): ${openFolios.length ? openFolios.join(' | ') : 'All folios settled ($0.00 due).'}.`,
      `Arrivals (${arrivals.length}, ${unassignedArrivals.length} unassigned): ${arrivals.map(r => `${r.id} ${r.guest} (${r.roomType}, ${r.suite}, ${r.suiteState}, ${r.total}) — ${r.note}`).join(' | ')}.`,
      `Housekeeping Queue (${hkQueue.length} active): ${hkQueue.map(t => `Suite ${t.id} [Wing ${t.wing}, ${t.status}, ${t.priority}, staff: ${t.staff}, note: ${t.note}]`).join(' | ')}.`,
      `Active Maint/DND Holds (${activeTickets.length}): ${activeTickets.map(t => `Suite ${t.id} [${t.kind.toUpperCase()} · ${t.priority} · ${t.owner}]: ${t.issue} — ${t.note}`).join(' | ')}.`,
      `Guest Messages (${unreadChats.length} unread): ${threads.map(th => `${th.title} [${th.tag}${th.unread ? ', UNREAD' : ''}]: "${th.preview}"`).join(' | ')}.`,
    ].join('\n');
  }, [
    suites,
    hkTasks,
    reservations,
    folios,
    tickets,
    threads,
    auditPosted,
    drawerClosed,
    shiftCollected,
    shiftCardCollected,
    shiftCashCollected,
    shiftCheckins,
    shiftCheckouts,
    shiftTurned,
  ]);

  const switchRole = useCallback((roleId: CopilotRoleId) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
    setActiveRoleId(roleId);
    const persona = COPILOT_PERSONAS.find(p => p.id === roleId);
    if (persona) {
      setActiveModel(persona.defaultModel);
    }
    setError(null);
  }, []);

  const stopStreaming = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
      setIsStreaming(false);
    }
  }, []);

  const clearActiveThread = useCallback(() => {
    stopStreaming();
    const persona = COPILOT_PERSONAS.find(p => p.id === activeRoleId) ?? COPILOT_PERSONAS[0];
    setAllThreads(prev => ({
      ...prev,
      [activeRoleId]: [
        {
          id: `welcome-${activeRoleId}-${Date.now()}`,
          role: 'model',
          text: persona.welcomeMessage,
          time: nowTimeLabel(),
          model: activeModel,
        },
      ],
    }));
    setError(null);
  }, [activeRoleId, activeModel, stopStreaming]);

  const sendPrompt = useCallback(
    async (rawText: string) => {
      const trimmed = rawText.trim();
      if (!trimmed || isStreaming) return;

      const roleId = activeRoleId;
      const model = activeModel;
      const timestamp = nowTimeLabel();
      const userMsgId = `u-${Date.now()}`;
      const modelMsgId = `m-${Date.now() + 1}`;

      const priorHistory = (allThreads[roleId] ?? [])
        .filter(m => !m.id.startsWith('welcome-') && !m.isError && m.text.trim().length > 0)
        .map(m => ({ role: m.role, text: m.text }));

      setError(null);
      setIsStreaming(true);

      setAllThreads(prev => ({
        ...prev,
        [roleId]: [
          ...(prev[roleId] ?? []),
          { id: userMsgId, role: 'user', text: trimmed, time: timestamp },
          { id: modelMsgId, role: 'model', text: '', time: timestamp, model },
        ],
      }));

      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        const idToken = await auth.currentUser?.getIdToken();
        if (!idToken) {
          throw new Error('Sign in as Front Desk to use the AI copilot.');
        }
        const response = await fetch(COPILOT_CHAT_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
          body: JSON.stringify({
            message: trimmed,
            roleId,
            model,
            history: priorHistory,
            propertyContext: buildPropertySnapshot(),
          }),
          signal: controller.signal,
        });

        if (!response.ok) {
          if (response.status === 404 && !COPILOT_API_BASE) {
            // Static hosting (GitHub Pages) has no /api/chat route.
            throw new Error(COPILOT_NOT_CONNECTED_MESSAGE);
          }
          let errMsg = `Request failed (${response.status})`;
          try {
            const payload = (await response.json()) as { error?: string };
            if (payload.error) errMsg = payload.error;
          } catch {
            // Keep default HTTP error message
          }
          throw new Error(errMsg);
        }

        const reader = response.body?.getReader();
        if (!reader) {
          throw new Error('Unable to read streaming response from server.');
        }

        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split('\n\n');
          buffer = events.pop() ?? '';

          for (const rawEvent of events) {
            const line = rawEvent
              .split('\n')
              .find(l => l.startsWith('data: '));
            if (!line) continue;

            const jsonStr = line.slice(6).trim();
            if (!jsonStr) continue;

            let parsed: { delta?: string; error?: string; done?: boolean };
            try {
              parsed = JSON.parse(jsonStr);
            } catch {
              continue;
            }

            if (parsed.error) {
              throw new Error(parsed.error);
            }

            if (parsed.delta) {
              accumulated += parsed.delta;
              const nextText = accumulated;
              setAllThreads(prev => ({
                ...prev,
                [roleId]: (prev[roleId] ?? []).map(m =>
                  m.id === modelMsgId ? { ...m, text: nextText } : m
                ),
              }));
            }
          }
        }
      } catch (err) {
        if ((err as Error).name === 'AbortError') {
          setAllThreads(prev => ({
            ...prev,
            [roleId]: (prev[roleId] ?? []).map(m =>
              m.id === modelMsgId && !m.text
                ? { ...m, text: 'Response stopped.' }
                : m
            ),
          }));
        } else {
          const errMsg = err instanceof Error ? err.message : 'Unable to reach Desk Copilot.';
          setError(errMsg);
          setAllThreads(prev => ({
            ...prev,
            [roleId]: (prev[roleId] ?? []).map(m =>
              m.id === modelMsgId
                ? { ...m, text: errMsg, isError: true }
                : m
            ),
          }));
        }
      } finally {
        if (abortControllerRef.current === controller) {
          abortControllerRef.current = null;
        }
        setIsStreaming(false);
      }
    },
    [activeRoleId, activeModel, allThreads, buildPropertySnapshot, isStreaming]
  );

  const messages = allThreads[activeRoleId] ?? [];

  return (
    <CopilotContext.Provider
      value={{
        activeRoleId,
        activePersona,
        activeModel,
        setActiveModel,
        switchRole,
        messages,
        allThreads,
        isStreaming,
        error,
        sendPrompt,
        stopStreaming,
        clearActiveThread,
        drawerOpen,
        setDrawerOpen,
      }}
    >
      {children}
    </CopilotContext.Provider>
  );
};

export function useCopilot() {
  const ctx = useContext(CopilotContext);
  if (!ctx) throw new Error('useCopilot must be used inside CopilotProvider');
  return ctx;
}
