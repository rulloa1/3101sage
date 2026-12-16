// One Messages inbox, one conversation per suite: the guest dashboard chat and
// the WhatsApp thread linked to the same suite are shown together, with the
// channel marked on each message.

/** Build the inbox rows: suites with a dashboard chat (merged with WhatsApp if linked), then other WhatsApp chats. */
export function buildDeskThreads({ guestChats = {}, conversations = [], seenAt = () => 0 }) {
    const portals = Object.values(guestChats).filter((p) => p && Number.isInteger(p.room));
    const portalRooms = new Set(portals.map((p) => p.room));
    const linked = new Map();
    const loose = [];
    (conversations || []).forEach((conv) => {
        if (!conv) return;
        const roomId = conv.roomId != null && Number.isInteger(Number(conv.roomId)) && Number(conv.roomId) > 0
            ? Number(conv.roomId)
            : null;
        if (roomId != null && portalRooms.has(roomId) && !linked.has(roomId)) linked.set(roomId, conv);
        else loose.push(conv);
    });

    const threads = [];
    portals.forEach((portal) => {
        const conv = linked.get(portal.room) || null;
        const messages = Array.isArray(portal.messages) ? portal.messages : [];
        const lastPortal = messages[messages.length - 1];
        const portalAt = Number(lastPortal?.at) || 0;
        const convAt = Number(conv?.lastAt) || 0;
        const fromPortal = Boolean(lastPortal) && portalAt >= convAt;
        const seen = Number(seenAt(portal.room)) || 0;
        const portalUnread = messages.some((m) => m && !m.staff && (Number(m.at) || 0) > seen);
        threads.push({
            key: `suite-${portal.room}`,
            room: portal.room,
            portal,
            conv,
            lastAt: Math.max(portalAt, convAt),
            lastBody: fromPortal ? (lastPortal.body || '') : (conv?.lastBody || ''),
            lastOut: fromPortal ? Boolean(lastPortal.staff) : conv?.lastDirection === 'out',
            unread: portalUnread || Boolean(conv?.unread),
            botHandedOff: conv?.botActive === false
        });
    });

    loose.forEach((conv) => {
        const roomId = conv.roomId != null && Number.isInteger(Number(conv.roomId)) && Number(conv.roomId) > 0
            ? Number(conv.roomId)
            : null;
        threads.push({
            key: `phone-${conv.phone}`,
            room: null,
            roomId,
            portal: null,
            conv,
            lastAt: Number(conv.lastAt) || 0,
            lastBody: conv.lastBody || '',
            lastOut: conv.lastDirection === 'out',
            unread: Boolean(conv.unread),
            botHandedOff: conv.botActive === false
        });
    });

    return threads.sort((a, b) => b.lastAt - a.lastAt);
}

/** One suite thread: dashboard and WhatsApp messages in time order, channel marked. */
export function mergeThreadMessages(portalMessages = [], whatsappMessages = []) {
    const merged = [];
    (portalMessages || []).forEach((m) => {
        if (!m || typeof m.body !== 'string') return;
        merged.push({
            key: `dash-${m.id}`,
            at: Number(m.at) || 0,
            side: m.staff ? 'out' : 'in',
            channel: 'dashboard',
            body: m.body
        });
    });
    (whatsappMessages || []).forEach((m) => {
        if (!m || typeof m.body !== 'string') return;
        merged.push({
            key: `wa-${m.id}`,
            at: Number(m.timestamp) || 0,
            side: m.direction === 'out' ? 'out' : 'in',
            channel: 'whatsapp',
            body: m.body
        });
    });
    return merged.sort((a, b) => a.at - b.at);
}

/** The channel the guest wrote on last, so the desk's reply goes where they are looking. */
export function lastIncomingChannel(messages = []) {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
        if (messages[i] && messages[i].side === 'in') return messages[i].channel;
    }
    return null;
}
