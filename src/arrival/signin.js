// RECORDING THE SIGN-IN, NOT JUST THE MESSAGE.
//
// A room card's code says SIGN IN, and the tap used to leave only a WhatsApp
// draft on the guest's own phone — no trace at all unless they pressed Send. So
// the tap also tells the desk: the suite is marked signed in on the front desk
// board, over the same no-backend channel the suite flyers already use
// (src/services/syncService.js → the operations topic the dashboard listens on).
//
// What this file can observe is the relay accepting the message, and nothing
// more: whether a dashboard was open to receive it is not knowable from the
// guest's phone. So `true` means "sent to the desk board", never "the desk has
// seen it", and the page words it that way.

import { ARRIVAL_WORKER_URL } from '../constants/arrival.js';
import { syncService } from '../services/syncService.js';

export const SIGNIN_TYPE = 'ARRIVAL_SIGNIN';

/** A suite number is 1–999; anything else did not come from a room card. */
function suiteNumber(room) {
  const text = String(room ?? '').trim();
  if (!/^\d{1,3}$/.test(text)) return null;
  const value = Number(text);
  return value >= 1 ? value : null;
}

/**
 * Store the sign-in on the arrival Worker, so a board opened later still sees
 * it. False when no Worker is configured or it refuses (503 until SIGNIN_KV
 * exists) — the sync channel may still have delivered it live.
 */
async function storeSignIn(suite, at) {
  if (!ARRIVAL_WORKER_URL) return false;
  try {
    const response = await fetch(`${ARRIVAL_WORKER_URL.replace(/\/+$/, '')}/signin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ room: suite, signedInAt: at }),
      cache: 'no-store',
      keepalive: true,
    });
    return response.ok;
  } catch {
    return false;
  }
}

/**
 * Tell the desk board that a guest is signing in to `room`. Two deliveries, in
 * parallel: the live sync channel (a board that is open already) and the Worker
 * (a board that opens later). Resolves true when either accepted it.
 */
export async function sendSignIn(room, at = new Date()) {
  const suite = suiteNumber(room);
  if (suite === null) return false;

  const time = at.getTime();
  const [relayed, stored] = await Promise.all([
    syncService
      .publish({ type: SIGNIN_TYPE, roomId: suite, signedInAt: time })
      .catch(() => false),
    storeSignIn(suite, time),
  ]);

  return relayed === true || stored === true;
}
