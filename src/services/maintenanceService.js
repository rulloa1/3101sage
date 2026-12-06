// MAINTENANCE TICKETS
// Every repair gets a ticket with three timestamps: reported, handyman
// dispatched, fixed. Response and fix times are what the owner (and guest
// reviews) actually judge, and they replace OYO's property-audit function.
// Stored on this device, like reservations.

const STORAGE_KEY = 'sage_maintenance_v1';
export const PRIORITIES = ['urgent', 'normal', 'low'];
// A ticket still open past this many hours shows as overdue.
export const OVERDUE_HOURS = { urgent: 4, normal: 24, low: 72 };

function normalise(raw) {
    if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string') return null;
    const num = v => (Number(v) > 0 ? Number(v) : null);
    return {
        id: raw.id,
        roomId: raw.roomId != null && Number.isFinite(Number(raw.roomId)) ? Number(raw.roomId) : null,
        issue: typeof raw.issue === 'string' ? raw.issue.slice(0, 200) : '',
        priority: PRIORITIES.includes(raw.priority) ? raw.priority : 'normal',
        openedAt: num(raw.openedAt) || Date.now(),
        dispatchedAt: num(raw.dispatchedAt),
        dispatchChannel: typeof raw.dispatchChannel === 'string' ? raw.dispatchChannel.slice(0, 16) : null,
        resolvedAt: num(raw.resolvedAt),
        resolution: typeof raw.resolution === 'string' ? raw.resolution.slice(0, 200) : '',
        cost: Number.isFinite(Number(raw.cost)) && Number(raw.cost) >= 0 ? Math.round(Number(raw.cost) * 100) / 100 : 0
    };
}

export function loadTickets() {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
        return Array.isArray(raw) ? raw.map(normalise).filter(Boolean) : [];
    } catch (e) {
        return [];
    }
}

export function saveTickets(list) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
}

export function ticketStatus(t) {
    if (t.resolvedAt) return 'resolved';
    if (t.dispatchedAt) return 'dispatched';
    return 'open';
}

export function openTicket(list, { roomId, issue, priority = 'normal', dispatchChannel = null }, now = Date.now()) {
    const ticket = normalise({
        id: `M_${now}_${Math.random().toString(36).slice(2, 7)}`,
        roomId, issue: (issue || '').trim() || 'Maintenance issue', priority,
        openedAt: now,
        dispatchedAt: dispatchChannel ? now : null,
        dispatchChannel
    });
    return [ticket, ...list];
}

// Dispatching a room that already has an unfinished ticket updates that ticket
// instead of opening a duplicate.
export function openOrDispatchForRoom(list, { roomId, issue, channel }, now = Date.now()) {
    const existing = list.find(t => t.roomId === Number(roomId) && !t.resolvedAt);
    if (!existing) return openTicket(list, { roomId, issue, priority: 'urgent', dispatchChannel: channel }, now);
    return list.map(t => (t.id === existing.id
        ? { ...t, dispatchedAt: t.dispatchedAt || now, dispatchChannel: t.dispatchChannel || channel, issue: t.issue || issue }
        : t));
}

export function markDispatched(list, id, channel = 'manual', now = Date.now()) {
    return list.map(t => (t.id === id && !t.dispatchedAt ? { ...t, dispatchedAt: now, dispatchChannel: channel } : t));
}

export function resolveTicket(list, id, { resolution = '', cost = 0 } = {}, now = Date.now()) {
    return list.map(t => (t.id === id && !t.resolvedAt
        ? normalise({ ...t, dispatchedAt: t.dispatchedAt || now, resolvedAt: now, resolution, cost })
        : t));
}

export function isOverdue(t, now = Date.now()) {
    if (t.resolvedAt) return false;
    return now - t.openedAt > OVERDUE_HOURS[t.priority] * 3600000;
}

const avg = values => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);

// Averages over tickets closed in the last `days` days.
export function ticketStats(list, now = Date.now(), days = 30) {
    const since = now - days * 86400000;
    const recent = list.filter(t => t.openedAt >= since);
    const dispatched = recent.filter(t => t.dispatchedAt);
    const resolved = recent.filter(t => t.resolvedAt);
    return {
        open: list.filter(t => !t.resolvedAt).length,
        overdue: list.filter(t => isOverdue(t, now)).length,
        avgResponseMin: (v => (v == null ? null : Math.round(v)))(avg(dispatched.map(t => (t.dispatchedAt - t.openedAt) / 60000))),
        avgFixHours: (v => (v == null ? null : Math.round(v * 10) / 10))(avg(resolved.map(t => (t.resolvedAt - t.openedAt) / 3600000))),
        resolved: resolved.length,
        cost: Math.round(resolved.reduce((s, t) => s + t.cost, 0) * 100) / 100
    };
}
