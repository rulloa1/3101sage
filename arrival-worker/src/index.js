// OYO 90631 · 3101 SAGE RD — AFTER-HOURS ARRIVAL ALERT
//
// A tiny Cloudflare Worker so the static arrival page (GitHub Pages) can push
// "a guest is at the door" to the after-hours phones. The page itself needs no
// setup: with no secrets here it answers 503 not_configured and the page falls
// back to a prefilled WhatsApp message. Set the secrets below and the same tap
// reaches both numbers server-side.
//
// Sends to BOTH after-hours numbers, over whichever provider is configured:
//   WhatsApp Cloud API  WHATSAPP_ACCESS_TOKEN + WHATSAPP_PHONE_NUMBER_ID
//   Telegram            TELEGRAM_BOT_TOKEN + TELEGRAM_CHAT_ID (comma-separated)
// Nothing here is ever exposed to the browser except what it already knows.

const DESK_NUMBER = '+18328340203'; // front desk / manager on duty
const TONY_NUMBER = '+17134460395'; // Tony — security

const MAX_BODY_BYTES = 2048;
const THROTTLE_SECONDS = 60;

// v25.0 is served until 29 Jul 2028; the old default (v21.0) is removed on
// 21 Jan 2027, after which Meta silently re-routes calls to another version.
const DEFAULT_GRAPH_VERSION = 'v25.0';
const DEFAULT_TEMPLATE_NAME = 'arrival_alert';
const DEFAULT_TEMPLATE_LANG = 'en_US';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function allowedOrigins(env) {
  return (env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function cors(response, request, env) {
  const origin = request?.headers.get('Origin');
  if (origin && allowedOrigins(env).includes(origin)) {
    response.headers.set('Access-Control-Allow-Origin', origin);
          response.headers.set('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type');
    response.headers.set('Access-Control-Max-Age', '86400');
    response.headers.append('Vary', 'Origin');
  }
  return response;
}

// The guest standing at the door at 1am has no app, no account and no name we
// can check, so this endpoint cannot require auth. What it can do is refuse
// every origin but the hotel's own page and rate-limit per IP — the alert text
// is fixed, so the worst a stranger can do is ring the same bell repeatedly.
function originAllowed(request, env) {
  const origin = request.headers.get('Origin');
  const allowed = allowedOrigins(env);
  if (!origin) return true; // curl / server-to-server: throttled, not trusted
  return allowed.length === 0 || allowed.includes(origin.replace(/\/+$/, ''));
}

// Always-on throttle, from isolate memory. A sign on the door means anyone who
// can read it can open the page and keep tapping, and ALERT_KV is optional, so
// the default has to hold with nothing configured. An isolate can be recycled
// and Cloudflare runs many, so this is not a hard global limit — it does catch
// the actual case: one person standing at one door, tapping again.
const THROTTLE_MAX_TRACKED = 1000;
const throttleSeen = new Map(); // ip -> timestamp when it may ring again

function withinThrottleWindow(ip) {
  const now = Date.now();
  const until = throttleSeen.get(ip);
  if (until !== undefined && until > now) return true;

  if (throttleSeen.size >= THROTTLE_MAX_TRACKED) {
    for (const [key, expires] of throttleSeen) if (expires <= now) throttleSeen.delete(key);
    // Still full of live entries: drop the oldest half. Forgetting a throttle
    // key is better than letting a flood grow this map without bound.
    let remaining = Math.ceil(throttleSeen.size / 2);
    for (const key of throttleSeen.keys()) {
      if (remaining-- <= 0) break;
      throttleSeen.delete(key);
    }
  }

  throttleSeen.set(ip, now + THROTTLE_SECONDS * 1000);
  return false;
}

async function throttled(env, request) {
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';

  // One alert per IP per minute, whatever else is or is not configured.
  if (withinThrottleWindow(ip)) return true;

  // With KV bound, the same window also holds across isolates and colos.
  if (!env.ALERT_KV) return false;
  const key = `arrival:${ip}`;
  if (await env.ALERT_KV.get(key)) return true;
  await env.ALERT_KV.put(key, '1', { expirationTtl: THROTTLE_SECONDS });
  return false;
}

function houstonTime(iso) {
  const date = iso ? new Date(iso) : new Date();
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  return safe.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: 'America/Chicago',
  });
}

function alertText(iso, room) {
  const time = houstonTime(iso);
  // A room card's code carries the suite; the shared door code carries nothing,
  // and the wording must stay exactly as it was for that case.
  return room
    ? `Guest in suite ${room}, arrived ${time}.`
    : `Guest at the front door of OYO 90631 (3101 Sage Rd), arrived ${time}.`;
}

function alertNumbers(env) {
  return (env.ALERT_WHATSAPP_NUMBERS || `${DESK_NUMBER},${TONY_NUMBER}`)
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);
}

// Template parameters reject newlines, tabs and runs of four or more spaces,
// and cap at 1024 characters. The alert is one short line already; flatten it
// anyway so a malformed body can never be the reason nobody was told.
// Exported for tests: the fixed alert text cannot reach this through /alert.
export function templateParam(text) {
  return String(text).replace(/\s+/g, ' ').trim().slice(0, 900);
}

// A guest at 1am has never messaged the hotel, so no 24-hour customer service
// window is open and free-form text is refused (131047). A pre-approved
// template is the only thing that gets delivered, so this always sends one:
// `arrival_alert` by default, whose body is
//   "Guest at the front door of OYO 90631 (3101 Sage Rd), arrived {{1}}."
// with the alert text as its single parameter. A template that is missing, not
// yet approved, or has a different variable count fails the send; Meta's reason
// is logged for `npx wrangler tail`.
async function sendWhatsApp(env, to, text) {
  const version = env.GRAPH_VERSION || DEFAULT_GRAPH_VERSION;
  const endpoint = `https://graph.facebook.com/${version}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  const body = {
    messaging_product: 'whatsapp',
    // Meta's `to` is digits with the country code; the configured numbers are
    // written with a leading "+", spaces and dots are easy to paste in, and a
    // malformed recipient fails the send at 1am.
    to: String(to).replace(/\D/g, ''),
    type: 'template',
    template: {
      name: env.WHATSAPP_TEMPLATE_NAME || DEFAULT_TEMPLATE_NAME,
      language: { code: env.WHATSAPP_TEMPLATE_LANG || DEFAULT_TEMPLATE_LANG },
      components: [{ type: 'body', parameters: [{ type: 'text', text: templateParam(text) }] }],
    },
  };

  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });
    if (response.ok) return true;
    // An unapproved template, a recipient missing from a test number's
    // allowlist and an expired token all look the same from the guest's side.
    // Log which one it was; the response to the browser stays generic.
    const detail = await response.text();
    console.error('whatsapp: send rejected', to, response.status, detail.slice(0, 400));
    return false;
  } catch (error) {
    console.error('whatsapp: send threw', to, String(error));
    return false;
  }
}

async function sendTelegram(env, text) {
  const chatIds = (env.TELEGRAM_CHAT_ID || '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);

  const results = await Promise.all(
    chatIds.map(async (chatId) => {
      try {
        const response = await fetch(
          `https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ chat_id: chatId, text, disable_web_page_preview: true }),
          },
        );
        return response.ok;
      } catch {
        return false;
      }
    }),
  );

  return results.filter(Boolean).length;
}

async function handleAlert(request, env) {
  if (!originAllowed(request, env)) {
    return json({ ok: false, reason: 'origin_not_allowed' }, 403);
  }

  if (await throttled(env, request)) {
    return json({ ok: false, reason: 'throttled' }, 429);
  }

  let arrivedAt;
  let room;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json({ ok: false, reason: 'too_large' }, 413);
    const body = raw ? JSON.parse(raw) : {};
    arrivedAt = body?.arrivedAt;
    // Only a plausible suite number travels into the message. Absent, "abc",
    // "1234", a number >999 or an object all fall back to front-door wording
    // rather than carrying a strange string into the alert.
    const candidate = String(body?.room ?? '').trim();
    room = /^\d{1,3}$/.test(candidate) ? candidate : undefined;
  } catch {
    arrivedAt = undefined; // a malformed body still means "guest is here"
  }

  const text = alertText(arrivedAt, room);
  const whatsappReady = Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID);
  const telegramReady = Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID);

  if (!whatsappReady && !telegramReady) {
    // Expected until the secrets exist: the page uses its no-setup fallback.
    return json({ ok: false, reason: 'not_configured' }, 503);
  }

  const [whatsappSent, telegramSent] = await Promise.all([
    whatsappReady
      ? Promise.all(alertNumbers(env).map((to) => sendWhatsApp(env, to, text))).then(
          (r) => r.filter(Boolean).length,
        )
      : 0,
    telegramReady ? sendTelegram(env, text) : 0,
  ]);

  const delivered = whatsappSent + telegramSent;
  if (delivered === 0) {
    return json({ ok: false, reason: 'delivery_failed' }, 502);
  }

  return json({ ok: true, delivered, whatsapp: whatsappSent, telegram: telegramSent });
}

// ---------------------------------------------------------------------------
// DURABLE SIGN-IN
//
// A room card's code says SIGN IN, and a guest scanning at 2am leaves no trace
// if the only delivery is a WhatsApp draft on their own phone. The page posts
// the suite here; the desk board reads it back when it opens, so an arrival is
// not lost because nobody had the board up at that minute.
//
// One key per suite (KV), last scan wins, expiring after a week: a stale badge
// must not outlive the stay it describes. No guest name is stored, only a suite
// number and a time.
// ---------------------------------------------------------------------------

const SIGNIN_TTL_SECONDS = 7 * 24 * 60 * 60;
const SIGNIN_THROTTLE_SECONDS = 15;
const signinSeen = new Map(); // ip -> timestamp when it may write again

function suiteOf(value) {
  const text = String(value ?? '').trim();
  if (!/^\d{1,3}$/.test(text)) return null;
  const number = Number(text);
  return number >= 1 ? number : null;
}

// A sign-in is cheap to repeat and harmless to overwrite, so its window is
// short and it is kept apart from the alert's: a guest who triggers both must
// never have the alert throttled by the sign-in riding alongside it.
function signinThrottled(ip) {
  const now = Date.now();
  const until = signinSeen.get(ip);
  if (until !== undefined && until > now) return true;
  if (signinSeen.size >= THROTTLE_MAX_TRACKED) signinSeen.clear();
  signinSeen.set(ip, now + SIGNIN_THROTTLE_SECONDS * 1000);
  return false;
}

async function handleSignIn(request, env) {
  if (!originAllowed(request, env)) {
    return json({ ok: false, reason: 'origin_not_allowed' }, 403);
  }
  if (!env.SIGNIN_KV) {
    // Expected until the namespace is created: the page keeps working, the
    // sign-in is simply live-only.
    return json({ ok: false, reason: 'storage_not_configured' }, 503);
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  if (signinThrottled(ip)) return json({ ok: false, reason: 'throttled' }, 429);

  let room = null;
  let at = Date.now();
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json({ ok: false, reason: 'too_large' }, 413);
    const body = raw ? JSON.parse(raw) : {};
    room = suiteOf(body?.room);
    const sent = Number(body?.signedInAt);
    // A phone with a wrong clock must not pin a suite into the future; past
    // times are kept as sent, so "signed in at 2:07" stays the time it was.
    if (Number.isFinite(sent) && sent > 0) at = Math.min(sent, Date.now() + 60000);
  } catch {
    room = null;
  }

  if (room === null) return json({ ok: false, reason: 'bad_room' }, 400);

  await env.SIGNIN_KV.put(`signin:${room}`, JSON.stringify({ room, at }), {
    expirationTtl: SIGNIN_TTL_SECONDS,
  });

  return json({ ok: true, room, at });
}

async function handleSignIns(request, env) {
  if (!originAllowed(request, env)) {
    return json({ ok: false, reason: 'origin_not_allowed' }, 403);
  }
  if (!env.SIGNIN_KV) {
    return json({ ok: false, reason: 'storage_not_configured' }, 503);
  }

  const { keys } = await env.SIGNIN_KV.list({ prefix: 'signin:' });
  const signins = await Promise.all(
    keys.map(async (key) => {
      const raw = await env.SIGNIN_KV.get(key.name);
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw);
        const room = suiteOf(parsed?.room);
        const at = Number(parsed?.at);
        if (room === null || !Number.isFinite(at) || at <= 0) return null;
        return { room, at };
      } catch {
        return null;
      }
    }),
  );

  return json({ ok: true, signins: signins.filter(Boolean).sort((a, b) => a.at - b.at) });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return cors(new Response(null, { status: 204 }), request, env);
    }

    if (url.pathname === '/' || url.pathname === '/alert') {
      if (request.method !== 'POST') {
        return cors(
          json({ ok: true, service: 'oyo-90631-arrival', hint: 'POST /alert' }),
          request,
          env,
        );
      }
      return cors(await handleAlert(request, env), request, env);
    }

    if (url.pathname === '/signin') {
      if (request.method !== 'POST') {
        return cors(json({ ok: false, reason: 'method_not_allowed' }, 405), request, env);
      }
      return cors(await handleSignIn(request, env), request, env);
    }

    if (url.pathname === '/signins') {
      if (request.method !== 'GET') {
        return cors(json({ ok: false, reason: 'method_not_allowed' }, 405), request, env);
      }
      return cors(await handleSignIns(request, env), request, env);
    }

    return cors(json({ ok: false, reason: 'not_found' }, 404), request, env);
  },
};
