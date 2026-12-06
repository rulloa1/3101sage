// HOTEL OCCUPANCY TAX (Houston, TX)
// Total 17% on taxable room revenue: 6% Texas (Comptroller), 7% City of
// Houston (Houston First), 2% Harris County and 2% Harris County-Houston
// Sports Authority (both filed with the Harris County Tax Office).
// A guest with the right to stay 30+ consecutive days is a "permanent
// resident" and generally exempt. Confirm current rates and filing rules with
// the bookkeeper before filing: this report prepares the numbers, it does not
// file anything.

export const HOT_RATES = [
    { key: 'state', label: 'Texas (Comptroller)', rate: 0.06 },
    { key: 'city', label: 'City of Houston', rate: 0.07 },
    { key: 'county', label: 'Harris County', rate: 0.02 },
    { key: 'sports', label: 'Houston Sports Authority', rate: 0.02 }
];
export const HOT_TOTAL_RATE = HOT_RATES.reduce((s, r) => s + r.rate, 0);
export const PERMANENT_RESIDENT_NIGHTS = 30;

const round = v => Math.round(v * 100) / 100;

function dayMs(iso) {
    return Date.parse(`${iso}T00:00:00Z`);
}

// Nights of [checkIn, checkOut) that fall inside the calendar month `ym` ("2026-12").
export function nightsInMonth(checkIn, checkOut, ym) {
    const [y, m] = ym.split('-').map(Number);
    const monthStart = Date.UTC(y, m - 1, 1);
    const monthEnd = Date.UTC(y, m, 1);
    const a = Math.max(dayMs(checkIn), monthStart);
    const b = Math.min(dayMs(checkOut), monthEnd);
    return b > a ? Math.round((b - a) / 86400000) : 0;
}

// One row per booking with nights in the month. Cancelled bookings are left
// out (a cancellation fee kept is taxable: add it by hand). `rate` is the
// reservation's nightly rate before tax.
export function hotReport(reservations, ym) {
    const rows = [];
    reservations.forEach((r) => {
        if (r.status === 'cancelled') return;
        const nights = nightsInMonth(r.checkIn, r.checkOut, ym);
        if (!nights) return;
        const stayNights = Math.round((dayMs(r.checkOut) - dayMs(r.checkIn)) / 86400000);
        const exempt = stayNights >= PERMANENT_RESIDENT_NIGHTS;
        const revenue = round(nights * (Number(r.rate) || 0));
        rows.push({
            id: r.id, guestName: r.guestName, roomId: r.roomId, source: r.source,
            checkIn: r.checkIn, checkOut: r.checkOut, nights, stayNights, rate: Number(r.rate) || 0,
            revenue, exempt, taxable: exempt ? 0 : revenue
        });
    });
    rows.sort((a, b) => a.checkIn.localeCompare(b.checkIn));

    const gross = round(rows.reduce((s, r) => s + r.revenue, 0));
    const exemptRevenue = round(rows.filter(r => r.exempt).reduce((s, r) => s + r.revenue, 0));
    const taxable = round(gross - exemptRevenue);
    const bySource = {};
    rows.forEach((r) => {
        const b = bySource[r.source] || (bySource[r.source] = { nights: 0, revenue: 0, taxable: 0 });
        b.nights += r.nights; b.revenue = round(b.revenue + r.revenue); b.taxable = round(b.taxable + r.taxable);
    });
    return {
        month: ym,
        rows,
        gross,
        exemptRevenue,
        taxable,
        roomNights: rows.reduce((s, r) => s + r.nights, 0),
        taxes: HOT_RATES.map(t => ({ ...t, amount: round(taxable * t.rate) })),
        totalTax: round(taxable * HOT_TOTAL_RATE),
        bySource
    };
}

export function hotReportCsv(report) {
    const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [['Guest', 'Suite', 'Source', 'Check-in', 'Check-out', 'Nights in month', 'Stay nights', 'Nightly rate', 'Room revenue', 'Exempt (30+ nights)', 'Taxable revenue'].map(esc).join(',')];
    report.rows.forEach(r => lines.push([r.guestName, r.roomId ?? '', r.source, r.checkIn, r.checkOut, r.nights, r.stayNights, r.rate, r.revenue, r.exempt ? 'yes' : 'no', r.taxable].map(esc).join(',')));
    lines.push('');
    lines.push(['Gross room revenue', report.gross].map(esc).join(','));
    lines.push(['Exempt revenue', report.exemptRevenue].map(esc).join(','));
    lines.push(['Taxable revenue', report.taxable].map(esc).join(','));
    report.taxes.forEach(t => lines.push([`${t.label} ${(t.rate * 100).toFixed(0)}%`, t.amount].map(esc).join(',')));
    lines.push(['Total hotel occupancy tax', report.totalTax].map(esc).join(','));
    return lines.join('\n');
}
