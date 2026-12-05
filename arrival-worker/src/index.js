// GALLERIA PARC — AFTER-HOURS ARRIVAL ALERT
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
    response.headers.set('Access-Control-Allow-Methods', 'POST,OPTIONS');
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

async function throttled(env, request) {
  if (!env.ALERT_KV) return false;
  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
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

function alertText(iso) {
  return `Guest at the front door of Galleria Parc, arrived ${houstonTime(iso)}.`;
}

function alertNumbers(env) {
  return (env.ALERT_WHATSAPP_NUMBERS || `${DESK_NUMBER},${TONY_NUMBER}`)
    .split(',')
    .map((n) => n.trim())
    .filter(Boolean);
}

async function sendWhatsApp(env, to, text) {
  const version = env.GRAPH_VERSION || 'v21.0';
  const endpoint = `https://graph.facebook.com/${version}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`;

  // Business-initiated messages only get through outside a 24-hour window as a
  // pre-approved template, so a template name is preferred when configured.
  const body = env.WHATSAPP_TEMPLATE_NAME
    ? {
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: {
          name: env.WHATSAPP_TEMPLATE_NAME,
          language: { code: env.WHATSAPP_TEMPLATE_LANG || 'en_US' },
          components: [{ type: 'body', parameters: [{ type: 'text', text }] }],
        },
      }
    : {
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { preview_url: false, body: text },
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
    if (!response.ok) return false;
    return true;
  } catch {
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
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES) return json({ ok: false, reason: 'too_large' }, 413);
    arrivedAt = raw ? JSON.parse(raw).arrivedAt : undefined;
  } catch {
    arrivedAt = undefined; // a malformed body still means "guest is here"
  }

  const text = alertText(arrivedAt);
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return cors(new Response(null, { status: 204 }), request, env);
    }

    if (url.pathname === '/' || url.pathname === '/alert') {
      if (request.method !== 'POST') {
        return cors(
          json({ ok: true, service: 'galleria-parc-arrival', hint: 'POST /alert' }),
          request,
          env,
        );
      }
      return cors(await handleAlert(request, env), request, env);
    }

    return cors(json({ ok: false, reason: 'not_found' }, 404), request, env);
  },
};
