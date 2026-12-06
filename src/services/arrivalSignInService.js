// READS THE DURABLE SIGN-INS THE ARRIVAL WORKER KEEPS.
//
// The live sync channel only reaches a dashboard that is already open. The
// Worker stores the last sign-in per suite (KV, one week), so the desk board can
// ask for them when it opens and show last night's arrivals instead of nothing.
//
// Nothing here is trusted blindly: the response is filtered down to a suite
// number and a timestamp, and anything else is dropped.

import { ARRIVAL_WORKER_URL } from '../constants/arrival.js';

const TIMEOUT_MS = 6000;

function suiteNumber(value) {
  const text = String(value ?? '').trim();
  if (!/^\d{1,3}$/.test(text)) return null;
  const number = Number(text);
  return number >= 1 ? number : null;
}

/**
 * Sign-ins stored by the Worker: `[{ room, at }]`, newest last.
 * Returns [] when there is no backend configured, on any error, or on a body
 * that does not look like a list — the board then simply shows what it has.
 */
export async function fetchSignIns(baseUrl = ARRIVAL_WORKER_URL) {
  if (!baseUrl) return [];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(`${baseUrl.replace(/\/+$/, '')}/signins`, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: controller.signal,
    });
    if (!response.ok) return [];

    const body = await response.json();
    const list = Array.isArray(body?.signins) ? body.signins : [];

    return list
      .map((entry) => ({ room: suiteNumber(entry?.room), at: Number(entry?.at) }))
      .filter((entry) => entry.room !== null && Number.isFinite(entry.at) && entry.at > 0)
      .sort((a, b) => a.at - b.at);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}
