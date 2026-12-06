import { ARRIVAL_WORKER_URL } from '../constants/arrival.js';

// THE ONE PLACE THE ARRIVAL ALERT LIVES.
//
// Everything about "tell the team a guest is at the door" is behind
// sendArrivalAlert() below. To swap the delivery later (a different worker,
// a paging vendor, Pusher, Twilio — anything), replace this file only; the
// page never needs to change.
//
// Default behaviour is ZERO SETUP: if ALERT_ENDPOINT is empty (the normal
// case until the arrival Worker is deployed), the guest gets a prefilled
// WhatsApp message to Tony, ready to send, and nothing is required from
// anyone. Set ALERT_ENDPOINT to the Worker URL to switch to a real
// server-side push to both after-hours numbers (see README).
//
// A window that opens is not proof WhatsApp took the message: wa.me redirects to
// a WhatsApp web page or to the app, and a device without WhatsApp lands on a
// download page. Nothing observable comes back from that cross-origin tab — not
// its URL, not its title, and `closed` says no more after a hand-off than before
// one — so `channel: "whatsapp"` deliberately means "a tab opened", never
// "delivered", and the page words it that way.

/** Worker endpoint that pushes the alert server-side. Empty (no Worker set in
 *  src/constants/arrival.js) = the no-setup WhatsApp fallback. */
const ALERT_ENDPOINT = ARRIVAL_WORKER_URL
  ? `${ARRIVAL_WORKER_URL.replace(/\/+$/, '')}/alert`
  : '';

/** Tony — security. The fallback composer is addressed to him. */
const TONY = '17134460395';

const DELIVERY_TIMEOUT_MS = 9000;

/** A suite number is 1–999 digits; anything else means the shared front door. */
export function validSuite(room) {
  const text = String(room ?? '').trim();
  if (!/^\d{1,3}$/.test(text)) return null;
  const value = Number(text);
  return value >= 1 ? String(value) : null;
}

/**
 * "Guest at the front door of OYO 90631 (3101 Sage Rd), arrived 1:07 AM."
 * or, scanned from a room card, "Guest in suite 106, arrived 1:07 AM."
 */
export function buildAlertMessage(at = new Date(), room = null) {
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const suite = validSuite(room);
  return suite
    ? `Guest in suite ${suite}, arrived ${time}.`
    : `Guest at the front door of OYO 90631 (3101 Sage Rd), arrived ${time}.`;
}

function withTimeout(ms) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return { signal: controller.signal, done: () => clearTimeout(timer) };
}

/**
 * Send the arrival alert.
 * Resolves to { ok, channel, message } — never throws.
 * channel: "server" (Worker accepted it) | "whatsapp" (guest sends from
 * their own phone) | "none" (nothing could be opened).
 *
 * `room` is a suite number from a room card's code: when it is valid the alert
 * names the suite, and the Worker is told so it can name it too. Anything else
 * is dropped, leaving the front-door alert exactly as it was.
 */
export async function sendArrivalAlert({ at = new Date(), room = null } = {}) {
  const message = buildAlertMessage(at, room);
  const suite = validSuite(room);

  if (ALERT_ENDPOINT) {
    const timeout = withTimeout(DELIVERY_TIMEOUT_MS);
    try {
      const response = await fetch(ALERT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          suite ? { arrivedAt: at.toISOString(), room: suite } : { arrivedAt: at.toISOString() },
        ),
        signal: timeout.signal,
        // The alert is worthless if it is served from a cache.
        cache: 'no-store',
        keepalive: true,
      });
      if (response.ok) {
        return { ok: true, channel: 'server', message };
      }
      // 503 = Worker deployed but no provider credentials yet: fall through
      // to the no-setup path instead of leaving the guest stuck.
    } catch {
      // Offline, timeout, worker down — same fall-through.
    } finally {
      timeout.done();
    }
  }

  return openWhatsAppFallback(message);
}

/**
 * Hand the guest a prefilled WhatsApp message to Tony, in a new tab.
 *
 * A new tab rather than navigating this one: the arrival page (with both
 * numbers on it) stays put whatever happens, and a browser that refuses to
 * open it — popup blocked, or a webview with no WhatsApp — hands back null,
 * which is a real failure and shows the call buttons.
 *
 * What comes back here is only "we handed off", so the caller must not treat it
 * as sent or even as "WhatsApp is on this phone". Detecting the difference
 * would need a signal the browser does not give across origins; guessing from
 * focus or a timer would be wrong on desktop, where the waiver tab legitimately
 * stays open after the app takes the message.
 */
function openWhatsAppFallback(message) {
  const url = `https://wa.me/${TONY}?text=${encodeURIComponent(message)}`;
  try {
    // Opened inside the tap's gesture, so iOS and Android open the app.
    const win = window.open(url, '_blank');
    if (!win) {
      return { ok: false, channel: 'none', message, url };
    }
    try {
      win.opener = null;
    } catch {
      // Cross-origin by now; nothing to detach.
    }
    return { ok: true, channel: 'whatsapp', message, url };
  } catch {
    return { ok: false, channel: 'none', message, url };
  }
}
