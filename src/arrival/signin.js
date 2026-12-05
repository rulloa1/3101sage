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
 * Tell the desk board that a guest is signing in to `room`.
 * Resolves true when the relay accepted the message; never throws.
 */
export async function sendSignIn(room, at = new Date()) {
  const suite = suiteNumber(room);
  if (suite === null) return false;
  try {
    return (await syncService.publish({
      type: SIGNIN_TYPE,
      roomId: suite,
      signedInAt: at.getTime(),
    })) === true;
  } catch {
    return false;
  }
}
