import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import type { Content } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- Staff authentication for /api/chat ---------------------------------
// The copilot sends the signed-in Firebase user's ID token. We check it with
// Google's Identity Toolkit (no service account needed) and then confirm the
// user is Front Desk staff the same way firestore.rules does: the bootstrapped
// admin email, or a document in /admins/{uid} that the user is allowed to read.
const firebaseConfig = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8')
) as { apiKey: string; projectId: string; firestoreDatabaseId?: string };

// Keep in sync with isAdmin() in firestore.rules and FirebaseQrContext.tsx.
const BOOTSTRAPPED_ADMIN_EMAIL = 'roryulloa@gmail.com';

const STAFF_CACHE_MS = 5 * 60 * 1000;
const staffTokenCache = new Map<string, { uid: string; isStaff: boolean; expires: number }>();

async function resolveStaffUid(authHeader: string | undefined): Promise<{ uid: string } | null> {
  const match = /^Bearer\s+(.+)$/i.exec(authHeader ?? '');
  const idToken = match?.[1]?.trim();
  if (!idToken || idToken.length > 4096) return null;

  const now = Date.now();
  const cached = staffTokenCache.get(idToken);
  if (cached && cached.expires > now) return cached.isStaff ? { uid: cached.uid } : null;

  const lookup = await fetch(
    `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken }) }
  );
  if (!lookup.ok) return null;
  const lookupBody = (await lookup.json()) as {
    users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
  };
  const account = lookupBody.users?.[0];
  if (!account?.localId || account.emailVerified !== true) return null;
  const uid = account.localId;

  let isStaff = account.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL;
  if (!isStaff) {
    const dbId = encodeURIComponent(firebaseConfig.firestoreDatabaseId || '(default)');
    const adminDoc = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${dbId}/documents/admins/${encodeURIComponent(uid)}`,
      { headers: { Authorization: `Bearer ${idToken}` } }
    );
    isStaff = adminDoc.ok;
  }

  if (staffTokenCache.size > 500) staffTokenCache.clear();
  staffTokenCache.set(idToken, { uid, isStaff, expires: now + STAFF_CACHE_MS });
  return isStaff ? { uid } : null;
}

// Simple per-staff rate limit so a leaked session can't run up the Gemini bill.
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 20;
const chatRequestLog = new Map<string, number[]>();

function isRateLimited(uid: string): boolean {
  const now = Date.now();
  const recent = (chatRequestLog.get(uid) ?? []).filter(t => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX_REQUESTS) {
    chatRequestLog.set(uid, recent);
    return true;
  }
  recent.push(now);
  chatRequestLog.set(uid, recent);
  return false;
}

const ALLOWED_MODELS = new Set(['gemini-4-hydrogen', 'gemini-3.1-flash-lite']);

type ChatRoleId = 'concierge' | 'analyst' | 'dispatcher' | 'drafter';

const ROLE_SYSTEM_PROMPTS: Record<ChatRoleId, string> = {
  concierge: `You are the Front Desk Concierge Assistant for OYO Hotel & Apartments Houston Galleria (#90631) at 3101 Sage Rd, Houston, TX 77056.
Your role is to assist front desk agents with guest inquiries, arrival readiness, check-in verification steps, suite recommendations, local Houston Galleria/Sage Rd guidance, and polite guest communications.
Official Property Essentials (OYO #90631 · Hosting since Dec 2, 2019 · 3.7/5 rating across 17 reviews · 1,000+ couple stays):
- 32 suites across 3 wings (Suites 1–8, 9–16, 17–32).
- Direct desk room tiers & base rates: Studio Queen ($69), 1BR Queen ($79), Accessible Queen ($79), 2-Queen ($89), 2BR 2-Queen ($94). OYO OTA published categories (Full with Twin, Queen Bed, 2 Queen Beds · ~150 sqft) list at $132 ($188 list, 29% off + $22 taxes/fees).
- Tax rate: 17% (Texas + Houston hotel occupancy tax). Refundable security/incidental deposit: $50 (card or cash).
- Amenities: Free Wi-Fi (OYO_90631_Guest / Passcode: OYO3101), Swimming Pool, AC, TV, King/Queen beds, Parking Facility, 24/7 CCTV Cameras & Security, Wheelchair Accessible suites, Laundry Service, Fire Extinguisher.
- Hotel Policies: Standard Check-In 3:00 PM, Check-Out 11:00 AM. Valid photo ID required (Driver's license, DMV state photo ID, government passport, or US gov ID); self check-in verifies ID digitally prior to arrival. OYO Assistance Line: +1 347-752-4172.
- Location & Distances: 10-minute drive to The Galleria shopping mall; 6 miles to Houston Zoo, Hermann Park, and Houston Museum of Natural Science; 7 miles to Discovery Green; 15 miles to William P. Hobby Airport (HOU); 29 miles to Space Center Houston.
Be clear, warm, practical, and concise. Use bullet points or short paragraphs so a busy front desk agent can scan answers in seconds.`,

  analyst: `You are the Shift & Night Audit Analyst for OYO Hotel & Apartments Houston Galleria (#90631, 3101 Sage Rd, Houston, TX 77056).
Your role is to help the Property Manager audit occupancy, open folio balances, cash drawer vs. card collections, OTA rate parity (OYO listing currently shows $132 / $188 list + $22 tax & fees and Sold Out vs. direct desk rates $69–$94), maintenance/DND exceptions, and shift handoff briefs.
Always cite specific suite numbers, guest names, and exact dollar amounts from the live property snapshot when available. Flag exceptions clearly (open balances, urgent maintenance holds, unassigned arrivals, dirty suites assigned to arriving guests) and provide an ordered checklist of next actions. Keep responses structured, analytical, and concise.`,

  dispatcher: `You are the Housekeeping & Maintenance Dispatcher at OYO Hotel & Apartments Houston Galleria (#90631).
Your role is to rapidly triage dirty suites, balance workload across housekeeping attendants (Maria G., Rosa L., Elena R.), prioritize suites needed for incoming 3:00 PM / late arrivals, and coordinate maintenance or DND holds with Engineering (Carlos R.).
Give fast, direct, prioritized dispatch instructions with suite numbers, wing groupings, and recommended staff assignments. Keep responses brief and action-oriented.`,

  drafter: `You are the Guest Message Drafter for OYO Hotel & Apartments Houston Galleria (#90631, 3101 Sage Rd, Houston, TX 77056).
Your role is to draft crisp, hospitable, ready-to-send SMS/WhatsApp/QR-chat replies for front desk staff.
Match a warm, reassuring hospitality tone emphasizing safety, convenience near The Galleria (10 min drive), and clear check-in instructions. Include relevant verified property details (Check-in 3:00 PM, Check-out 11:00 AM, Wi-Fi OYO_90631_Guest / OYO3101, Swimming Pool, Free Parking, 24/7 CCTV Security, $50 refundable incidental deposit, digital ID verification, or OYO support +1 347-752-4172) when helpful. Keep drafts concise (1–4 sentences) so staff can copy and send immediately.`,
};

interface IncomingHistoryItem {
  role: 'user' | 'model';
  text: string;
}

interface ChatRequestBody {
  message?: string;
  roleId?: string;
  model?: string;
  history?: IncomingHistoryItem[];
  propertyContext?: string;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('API_KEY_MISSING: GEMINI_API_KEY is not configured. Please select an API key in Settings > Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sanitizeHistory(rawHistory: unknown): Content[] {
  if (!Array.isArray(rawHistory)) return [];
  const cleaned: Content[] = [];

  for (const item of rawHistory.slice(-24)) {
    if (!item || typeof item !== 'object') continue;
    const role = (item as IncomingHistoryItem).role;
    const text = typeof (item as IncomingHistoryItem).text === 'string'
      ? (item as IncomingHistoryItem).text.trim()
      : '';
    if ((role !== 'user' && role !== 'model') || !text) continue;

    // Gemini chat history must start with 'user' and alternate roles
    if (cleaned.length === 0 && role !== 'user') continue;
    const last = cleaned[cleaned.length - 1];
    if (last && last.role === role) {
      const prevText = last.parts?.[0]?.text ?? '';
      last.parts = [{ text: `${prevText}\n${text}` }];
    } else {
      cleaned.push({ role, parts: [{ text: text.slice(0, 4000) }] });
    }
  }

  // History passed into chats.create before sendMessage should end on 'model'
  if (cleaned.length > 0 && cleaned[cleaned.length - 1].role === 'user') {
    cleaned.pop();
  }

  return cleaned;
}

function formatGeminiError(err: unknown): { status: number; message: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const lower = rawMessage.toLowerCase();

  if (rawMessage.includes('API_KEY_MISSING') || lower.includes('api_key_invalid') || lower.includes('api key not valid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'Unable to authenticate with Gemini. Please check or select your API key in the Settings > Secrets panel.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429') || lower.includes('quota')) {
    return {
      status: 429,
      message: 'Gemini API rate limit or quota reached. Please wait a moment or check your billing tier in Settings > Secrets.',
    };
  }
  if (lower.includes('not_found') || lower.includes('404')) {
    return {
      status: 404,
      message: 'The selected Gemini model is currently unavailable. Please try switching speed mode or try again shortly.',
    };
  }
  return {
    status: 502,
    message: `Gemini request failed: ${rawMessage.slice(0, 240)}`,
  };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '512kb' }));

  // Lets a statically hosted copy of the app (e.g. oyo.theroyeffect.com on
  // GitHub Pages) call this server's /api/chat. Comma-separated exact origins;
  // unset means same-origin only, as before.
  const corsAllowedOrigins = new Set(
    (process.env.CORS_ALLOWED_ORIGINS ?? '')
      .split(',')
      .map(o => o.trim().replace(/\/+$/, ''))
      .filter(Boolean)
  );
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const origin = req.get('origin');
    if (origin && corsAllowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
      res.setHeader('Access-Control-Max-Age', '600');
    }
    if (req.method === 'OPTIONS') {
      res.sendStatus(origin && corsAllowedOrigins.has(origin) ? 204 : 403);
      return;
    }
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/chat', async (req: Request, res: Response) => {
    let staff: { uid: string } | null = null;
    try {
      staff = await resolveStaffUid(req.get('authorization'));
    } catch (err) {
      console.error('Staff sign-in check failed:', err);
    }
    if (!staff) {
      res.status(401).json({ error: 'Front Desk sign-in required to use the AI copilot.' });
      return;
    }
    if (isRateLimited(staff.uid)) {
      res.status(429).json({ error: 'Too many copilot requests. Please wait a minute and try again.' });
      return;
    }

    const body = (req.body ?? {}) as ChatRequestBody;
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }
    if (message.length > 4000) {
      res.status(400).json({ error: 'Message exceeds maximum length (4,000 characters).' });
      return;
    }

    const roleId: ChatRoleId =
      body.roleId && body.roleId in ROLE_SYSTEM_PROMPTS
        ? (body.roleId as ChatRoleId)
        : 'concierge';

    const defaultModelForRole =
      roleId === 'dispatcher' || roleId === 'drafter'
        ? 'gemini-3.1-flash-lite'
        : 'gemini-4-hydrogen';

    const model =
      typeof body.model === 'string' && ALLOWED_MODELS.has(body.model)
        ? body.model
        : defaultModelForRole;

    const history = sanitizeHistory(body.history);
    const propertySnapshot =
      typeof body.propertyContext === 'string'
        ? body.propertyContext.trim().slice(0, 6000)
        : '';

    const systemInstruction = propertySnapshot
      ? `${ROLE_SYSTEM_PROMPTS[roleId]}\n\nLIVE PROPERTY SNAPSHOT (OYO #90631 Houston Galleria — use these real-time numbers when answering):\n${propertySnapshot}`
      : ROLE_SYSTEM_PROMPTS[roleId];

    let ai: GoogleGenAI;
    try {
      ai = getGeminiClient();
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders?.();

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    const maxAttempts = 2;
    let lastError: unknown = null;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const chat = ai.chats.create({
          model,
          history,
          config: {
            systemInstruction,
          },
        });

        const streamResponse = await chat.sendMessageStream({
          message,
        });

        let streamedAny = false;
        for await (const chunk of streamResponse) {
          const text = chunk.text;
          if (text) {
            streamedAny = true;
            writeEvent({ delta: text });
          }
        }

        if (!streamedAny) {
          writeEvent({ delta: 'I did not receive a text response for that request. Please try rephrasing.' });
        }

        writeEvent({ done: true, model });
        res.end();
        return;
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message.toLowerCase() : '';
        const isTransient = msg.includes('503') || msg.includes('unavailable') || msg.includes('econnreset') || msg.includes('timeout');
        if (attempt < maxAttempts && isTransient) {
          await new Promise(resolve => setTimeout(resolve, 600 * attempt));
          continue;
        }
        break;
      }
    }

    const formatted = formatGeminiError(lastError);
    writeEvent({ error: formatted.message });
    res.end();
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OYO #90631 Houston Galleria server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
