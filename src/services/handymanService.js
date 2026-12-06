// WhatsApp click-to-chat takes an international number without the leading +.
export function normalizeHandymanNumber(input) {
    const normalized = input.trim().replace(/[\s().-]/g, '');
    return /^\+[1-9]\d{6,14}$/.test(normalized) ? normalized.slice(1) : null;
}

export function buildHandymanMessage(room, notes) {
    const issue = notes.trim() || 'Maintenance issue reported';
    return `[URGENT REPAIR] 3101 Sage Rd\nRoom: ${room.id} (${room.type}, Floor ${room.floor})\nIssue: ${issue}\nPlease report to Front Desk upon arrival.`;
}

export function buildHandymanWhatsAppUrl(number, room, notes) {
    return `https://wa.me/${number}?text=${encodeURIComponent(buildHandymanMessage(room, notes))}`;
}

export function buildHandymanSmsUrl(number, room, notes) {
    return `sms:+${number}?body=${encodeURIComponent(buildHandymanMessage(room, notes))}`;
}
