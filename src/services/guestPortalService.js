// Guest dashboard conversations, read and answered from the staff side.
//
// The Worker keeps each suite's guest chat under its own token (see
// worker/src/guestPortal.js). Staff can read any suite's chat with the staff
// key, and post into it when the current token is passed as `thread`, so the
// desk does not have to open the suite statement to see what a guest asked.
//
// Only suites the desk has issued a link for are polled: keeping the list in
// this device's storage avoids asking the Worker about 82 empty suites.

import { WHATSAPP_API_BASE, isWhatsAppConfigured } from '../constants/integrations';
import { getStaffKey } from './whatsappService';

const ROOMS_KEY = 'sage_guest_portals';
const seenKey = (room) => `sage_guest_seen_${room}`;

function readJson(key, fallback) {
    try {
        const value = JSON.parse(localStorage.getItem(key) || 'null');
        return value ?? fallback;
    } catch (e) {
        return fallback;
    }
}

/** Remember that this suite has (or had) a guest dashboard link. */
export function rememberGuestPortal(room) {
    const id = Number(room);
    if (!Number.isInteger(id) || id < 1) return;
    const rooms = readJson(ROOMS_KEY, []);
    if (!Array.isArray(rooms) || rooms.includes(id)) return;
    try {
        localStorage.setItem(ROOMS_KEY, JSON.stringify([...rooms, id].sort((a, b) => a - b)));
    } catch (e) {}
}

/** Stop watching a suite (its link and chat have moved to another suite). */
export function forgetGuestPortal(room) {
    const id = Number(room);
    if (!Number.isInteger(id) || id < 1) return;
    const rooms = readJson(ROOMS_KEY, []);
    if (Array.isArray(rooms)) {
        try {
            localStorage.setItem(ROOMS_KEY, JSON.stringify(rooms.filter((r) => Number(r) !== id)));
        } catch (e) {}
    }
    try {
        localStorage.removeItem(seenKey(id));
    } catch (e) {}
}

export function guestPortalRooms() {
    const rooms = readJson(ROOMS_KEY, []);
    return Array.isArray(rooms) ? rooms.filter((room) => Number.isInteger(Number(room))) : [];
}

export function guestPortalSeen(room) {
    const at = Number(localStorage.getItem(seenKey(room)));
    return Number.isFinite(at) && at > 0 ? at : 0;
}

export function markGuestPortalSeen(room, at) {
    if (!Number.isFinite(at) || at <= 0) return;
    try {
        localStorage.setItem(seenKey(room), String(at));
    } catch (e) {}
}

function staffHeaders() {
    const key = getStaffKey();
    if (!key) return null;
    return { Authorization: `Bearer ${key}`, Accept: 'application/json' };
}

/** One suite's guest chat, or null when there is no link/key. */
export async function fetchGuestPortal(room) {
    if (!isWhatsAppConfigured()) return null;
    const headers = staffHeaders();
    if (!headers) return null;
    try {
        const res = await fetch(`${WHATSAPP_API_BASE}/staff/guest-portal/${room}?action=`, { headers, cache: 'no-store' });
        if (!res.ok) return null;
        const data = await res.json();
        if (!data || !data.token) return null;
        return {
            room: Number(room),
            token: data.token,
            expires: Number(data.expires) || null,
            statement: data.statement || null,
            messages: Array.isArray(data.messages) ? data.messages.filter((m) => m && typeof m.body === 'string') : []
        };
    } catch (e) {
        return null;
    }
}

/**
 * Answer a guest in their dashboard chat. Resolves the stored message (so the
 * desk can show it at once — the Worker's KV read right after a write can still
 * return the old thread) or null.
 */
export async function sendGuestPortalMessage(room, token, body) {
    if (!isWhatsAppConfigured()) return null;
    const headers = staffHeaders();
    const text = String(body || '').trim();
    if (!headers || !token || !text) return null;
    try {
        const query = `action=&thread=${encodeURIComponent(token)}`;
        const res = await fetch(`${WHATSAPP_API_BASE}/staff/guest-portal/${room}?${query}`, {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ body: text })
        });
        if (!res.ok) return null;
        const data = await res.json().catch(() => null);
        return data?.message || { id: `local_${Date.now()}`, at: Date.now(), body: text, staff: true };
    } catch (e) {
        return null;
    }
}

/**
 * Move a suite's guest dashboard to another suite after Move Guest. The Worker
 * keeps the same link, access code, statement and chat under the new suite
 * number; this device's watch list and read mark follow it. Returns:
 *   null                     no staff key / Worker not configured
 *   { moved: true, room }    link and chat now belong to the new suite
 *   { moved: false }         the old suite had no active link to move
 *   { error: string }        the Worker could not be reached
 */
export async function moveGuestPortal(fromRoom, toRoom) {
    const from = Number(fromRoom);
    const to = Number(toRoom);
    if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < 1 || from === to) return null;
    if (!isWhatsAppConfigured()) return null;
    const headers = staffHeaders();
    if (!headers) return null;
    try {
        const res = await fetch(`${WHATSAPP_API_BASE}/staff/guest-portal/${from}?action=move`, {
            method: 'POST',
            headers: { ...headers, 'Content-Type': 'application/json' },
            body: JSON.stringify({ toRoom: to })
        });
        if (!res.ok) return { error: `Guest dashboard link not moved (${res.status})` };
        const data = await res.json().catch(() => null);
        if (!data?.moved) {
            forgetGuestPortal(from);
            return { moved: false };
        }
        const seenAt = guestPortalSeen(from);
        forgetGuestPortal(from);
        rememberGuestPortal(to);
        if (seenAt > 0) markGuestPortalSeen(to, seenAt);
        return { moved: true, room: to, token: data.token || null };
    } catch (e) {
        return { error: 'Guest dashboard link not moved — no connection' };
    }
}
