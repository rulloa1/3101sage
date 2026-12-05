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

/** Worker URL that pushes the alert server-side, e.g.
 *  "https://galleria-parc-arrival.<account>.workers.dev/alert".
 *  Empty = no-setup WhatsApp fallback. */
const ALERT_ENDPOINT = '';

/** Tony — security. The fallback composer is addressed to him. */
const TONY = '17134460395';

const DELIVERY_TIMEOUT_MS = 9000;

/** "Guest at the front door of Galleria Parc, arrived 1:07 AM." */
export function buildAlertMessage(at = new Date()) {
  const time = at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `Guest at the front door of Galleria Parc, arrived ${time}.`;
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
 */
export async function sendArrivalAlert({ at = new Date() } = {}) {
  const message = buildAlertMessage(at);

  if (ALERT_ENDPOINT) {
    const timeout = withTimeout(DELIVERY_TIMEOUT_MS);
    try {
      const response = await fetch(ALERT_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ arrivedAt: at.toISOString() }),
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

/* How long the page waits for WhatsApp to take over before deciding the hand-off
 * failed. Short enough that a guest is never left waiting at the door. */
const HANDOFF_GRACE_MS = 2200;

/**
 * Hand the guest a prefilled WhatsApp message to Tony.
 * Resolves ok:true only if the browser actually acted on the link (the page
 * went away — to the app or to WhatsApp web). If nothing happens, that is a
 * real failure and the guest gets the call buttons instead of a false
 * "we've got it".
 */
function openWhatsAppFallback(message) {
  const url = `https://wa.me/${TONY}?text=${encodeURIComponent(message)}`;

  return new Promise((resolve) => {
    let settled = false;
    let timer;

    function settle(opened) {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onLeave);
      window.removeEventListener('blur', onLeave);
      resolve(
        opened
          ? { ok: true, channel: 'whatsapp', message, url }
          : { ok: false, channel: 'none', message, url },
      );
    }

    function onVisibility() {
      if (document.visibilityState === 'hidden') settle(true);
    }
    function onLeave() {
      settle(true);
    }

    // The page leaving = the link worked (app switch or same-tab WhatsApp).
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onLeave);
    window.addEventListener('blur', onLeave);

    timer = setTimeout(() => settle(false), HANDOFF_GRACE_MS);

    // Deferred a beat so the confirmation state paints before the hand-off:
    // on a laptop WhatsApp opens as a page and the guest should still see what
    // happens next. A plain navigation is not popup-blocked on iOS/Android.
    setTimeout(() => {
      try {
        window.location.href = url;
      } catch {
        settle(false);
      }
    }, 250);
  });
}
