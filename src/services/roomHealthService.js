// ROOM HEALTH
// Repair logs in hotel software record a fix and forget it. Owners care about
// the pattern: the suite whose AC has been "fixed" three times this quarter is
// costing more in call-outs and bad reviews than the part would. This reads the
// maintenance tickets already kept in the app, sorts each into a plain category
// and flags suites where the same kind of problem came back inside the window.

const DAY = 86400000;

// Order matters: the first match wins, so "AC leak" is AC, not plumbing.
const CATEGORIES = [
    ['ac', /\b(a\/?c|air\s*con\w*|hvac|cool\w*|heat\w*|thermostat|ptac|filter)\b/i],
    ['pests', /\b(roach\w*|bug\w*|bed\s*bugs?|pest\w*|mice|mouse|rats?|ants?|termite\w*)\b/i],
    ['lock', /\b(lock\w*|keys?|keycard\w*|deadbolt|door\s*handle)\b/i],
    ['appliance', /\b(fridge|refrigerator|microwave|stove|range|oven|dishwasher|washer|dryer|freezer|ice\s*maker)\b/i],
    ['plumbing', /\b(leak\w*|toilet\w*|drain\w*|sink\w*|shower\w*|tub|faucet\w*|clog\w*|water|pipe\w*|plumb\w*)\b/i],
    ['tv', /\b(tv|television|remote|cable|wi-?fi|internet)\b/i],
    ['electrical', /\b(light\w*|bulb\w*|power|outlet\w*|breaker\w*|electric\w*|switch\w*)\b/i]
];

export const CATEGORY_LABELS = {
    en: { ac: 'AC / heat', plumbing: 'Plumbing', lock: 'Door lock', appliance: 'Kitchen appliance', pests: 'Pests', tv: 'TV / Wi-Fi', electrical: 'Electrical', other: 'Other' },
    es: { ac: 'A/C / calefacción', plumbing: 'Plomería', lock: 'Cerradura', appliance: 'Electrodoméstico', pests: 'Plagas', tv: 'TV / Wi-Fi', electrical: 'Eléctrico', other: 'Otro' }
};

export function issueCategory(issue = '') {
    const text = String(issue);
    const hit = CATEGORIES.find(([, pattern]) => pattern.test(text));
    return hit ? hit[0] : 'other';
}

export function roomHealth(tickets = [], { now = Date.now(), days = 90 } = {}) {
    const since = now - days * DAY;
    const recent = tickets.filter(t => t && t.roomId != null && Number(t.openedAt) >= since);
    const byRoom = new Map();
    recent.forEach((t) => {
        const id = Number(t.roomId);
        if (!byRoom.has(id)) byRoom.set(id, []);
        byRoom.get(id).push(t);
    });

    const categoryTotals = {};
    const rooms = [...byRoom.entries()].map(([roomId, list]) => {
        const byCategory = {};
        let cost = 0;
        let fixHours = 0;
        let fixed = 0;
        list.forEach((t) => {
            const cat = issueCategory(t.issue);
            byCategory[cat] = (byCategory[cat] || 0) + 1;
            categoryTotals[cat] = (categoryTotals[cat] || 0) + 1;
            cost += Number(t.cost) || 0;
            if (t.resolvedAt) {
                fixHours += (Number(t.resolvedAt) - Number(t.openedAt)) / 3600000;
                fixed += 1;
            }
        });
        const repeats = Object.entries(byCategory)
            .filter(([cat, n]) => n >= 2 && cat !== 'other')
            .sort((a, b) => b[1] - a[1])
            .map(([cat]) => cat);
        return {
            roomId,
            count: list.length,
            open: list.filter(t => !t.resolvedAt).length,
            cost: Math.round(cost * 100) / 100,
            byCategory,
            repeats,
            avgFixHours: fixed ? Math.round((fixHours / fixed) * 10) / 10 : null,
            lastAt: Math.max(...list.map(t => Number(t.openedAt) || 0))
        };
    }).sort((a, b) => b.repeats.length - a.repeats.length || b.count - a.count || b.cost - a.cost || a.roomId - b.roomId);

    const top = Object.entries(categoryTotals).filter(([cat]) => cat !== 'other').sort((a, b) => b[1] - a[1])[0];
    return {
        days,
        rooms,
        flagged: rooms.filter(r => r.repeats.length).length,
        totalCost: Math.round(rooms.reduce((sum, r) => sum + r.cost, 0) * 100) / 100,
        topCategory: top ? top[0] : null
    };
}
