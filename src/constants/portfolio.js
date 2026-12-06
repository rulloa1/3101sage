// WHAT HAS BEEN BUILT FOR 3101 SAGE
// One list, used by the in-app portfolio page (#portfolio) and the printable
// owner PDF (scripts/build-portfolio-pdf.mjs). The site is public, so nothing
// here may mention franchise plans: those live only in the private PDF.

export const PORTFOLIO_STATS = [
    { value: '65', label: 'updates shipped', note: 'Nov 15 – Dec 5, 2026' },
    { value: '10', label: 'work areas in one app', note: 'desk to tax report' },
    { value: '51', label: 'automated checks', note: 'run before every release' },
    { value: 'EN / ES', label: 'fully bilingual', note: 'desk and housekeeping' }
];

export const PORTFOLIO_MODULES = [
    {
        icon: 'fa-desktop', title: 'Front Desk',
        benefit: 'One live picture of every suite, so the desk sells only rooms that are actually ready.',
        items: [
            'Live room board in table, card and board layouts, with check-in readiness',
            'Walk-in finder: every clean, inspected suite in one tap',
            'Early check-in fee capture and daily total',
            'Keycard sleeve and Wi-Fi slip with a billing notice that heads off card disputes',
            'Shift report ready to paste into WhatsApp, with cash reconciliation and suites that owe',
            'Real room list imported from a spreadsheet; never shows invented suites'
        ]
    },
    {
        icon: 'fa-broom', title: 'Housekeeping',
        benefit: 'Faster room turns and fewer cleanliness complaints, in English or Spanish.',
        items: [
            'Phone-first view with large buttons and cleaning timers',
            'Queue ordered by urgency (arrivals first)',
            'Mandatory 3-point quality check before a room is marked ready: linens, bathroom, AC and remote',
            'One-tap English / Spanish'
        ]
    },
    {
        icon: 'fa-calendar-check', title: 'Reservations',
        benefit: 'Direct bookings the property controls, with no double-booking.',
        items: [
            'Direct, phone, walk-in, corporate and booking-site reservations in one list',
            'Automatic block on double-booking a suite',
            '14-night availability grid that flags overbooked nights',
            'Arrivals, departures, in-house and guests waiting for a key'
        ]
    },
    {
        icon: 'fa-cash-register', title: 'Cash & Folios',
        benefit: 'Every dollar tied to a suite and an envelope, so the drawer always counts out.',
        items: [
            'Charges, cash and card payments per suite',
            'Cash envelopes per suite and stamped drawer drops',
            'Guest balance statement by link or QR code',
            'Suites that owe flagged on the room board'
        ]
    },
    {
        icon: 'fa-screwdriver-wrench', title: 'Maintenance',
        benefit: 'Repairs tracked from report to fix, so nothing is forgotten and response times are measured.',
        items: [
            'One-tap WhatsApp or SMS to the handyman with suite and issue',
            'Ticket per repair: reported, dispatched, fixed',
            'Average response time, time to fix, overdue repairs and repair cost'
        ]
    },
    {
        icon: 'fa-whatsapp', brand: true, title: 'Guest Messaging',
        benefit: 'Guests and staff talk on WhatsApp, and an assistant answers booking questions around the clock.',
        items: [
            'Real two-way WhatsApp inside the dashboard',
            'Booking assistant that takes reservations and steps aside when staff reply',
            'Protected by a staff access key; no message content on public channels'
        ]
    },
    {
        icon: 'fa-qrcode', title: 'Guest Self-Service',
        benefit: 'Guests ask for towels or check their balance from their phone, without calling the desk.',
        items: [
            'Printable QR sign for every suite',
            'Housekeeping requests sent straight to the team',
            'Guest portal with access code: balance, payments and messages',
            'Mobile guest page with photos and arrival directions'
        ]
    },
    {
        icon: 'fa-file-invoice-dollar', title: 'Taxes & Deposits',
        benefit: 'Monthly hotel tax numbers and bank reconciliation prepared automatically.',
        items: [
            'Houston hotel occupancy tax report (17%: state, city, county, sports authority)',
            '30+ night stays separated as exempt; CSV for the bookkeeper',
            'Cash drops matched to bank deposits; card payments matched to processor settlements'
        ]
    },
    {
        icon: 'fa-chart-line', title: 'Owner View',
        benefit: 'The owner can see how the property runs without being on site.',
        items: [
            'Owner showcase page and property audit with on-site photo evidence',
            'Printable executive memo',
            'Weekly scorecard workbook for occupancy, rate, revenue, reviews and repairs'
        ]
    },
    {
        icon: 'fa-rotate', title: 'Reliability',
        benefit: 'Works on any phone, tablet or PC, and devices stay in step.',
        items: [
            'Real-time sync between front desk and housekeeping devices, encrypted',
            'Devices merge changes instead of overwriting each other',
            'Installs to a phone home screen; light and dark themes',
            'Automatic publishing and 51 automated checks on every update'
        ]
    }
];

export const PORTFOLIO_DOCUMENTS = [
    { title: 'OYO Operating Model and Pilot Recommendations', kind: 'Report (.docx)' },
    { title: '90-Day Pilot Workbook: gates, weekly KPIs, revenue scenarios', kind: 'Workbook (.xlsx)' },
    { title: 'Executive Pitch Memo', kind: 'Memo' },
    { title: 'Guest Dashboard Suite Signs', kind: 'Print-ready PDF' }
];
