// A snapshot of what the OYO #90631 listing actually said on `capturedAt`.
//
// Nothing here is a live feed. The page it was read from is public and changes
// without notice (rate, rating, sold-out state, room names), so the audit tab
// prints the capture date next to the numbers instead of calling them "live".
// Re-read the listing and update this file when the owner asks for a fresh
// audit — the checks below are the only thing that has to be rewritten.
export const OTA_LISTING = {
    capturedAt: '2026-12-06',
    sourceUrl: 'https://www.oyorooms.com/us/90631/?latitude=29.73487&longitude=-95.4666&locale=en',
    propertyId: 90631,
    oyoCategory: 'C77027',
    name: 'OYO Hotel & Apartments Houston Galleria',
    address: '3101, Sage Rd, Houston, Texas, 77056',
    rating: 3.7,
    ratingLabel: 'Good',
    ratingCount: 17,
    // $132 taken from a struck-through $188, plus "$22 taxes & fee".
    price: { from: 132, was: 188, taxes: 22 },
    policy: { checkIn: '3:00 PM', checkOut: '11:00 AM' },
    soldOutOnCapture: true,
    roomTypes: [
        { name: 'Full bed with Twin', size: '150 sq ft approx' },
        { name: 'Queen Bed', size: '150 sq ft approx' },
        { name: '2 Queen Beds', size: '150 sq ft approx' }
    ],
    amenities: [
        'Free WiFi', 'AC', 'TV', 'Swimming pool', 'Parking facility',
        'Laundry service', 'CCTV cameras', 'Wheelchair accessible'
    ],
    // The only number printed on the listing. It is OYO's guest support line,
    // not the building.
    supportPhone: '+1 347-752-4172',
    descriptionClaims: [
        '“just a 10-minute drive from the Galleria shopping mall”',
        '6 miles from Houston Zoo and Hermann Park',
        '15 miles drive from William P. Hobby Airport',
        '“served more than 1000 couple stays”',
        '“delighting guests since 02 Dec 2019”'
    ]
};

// What the listing claims, set against what the building and this app know.
// status: 'match' (agrees), 'wrong' (contradicts the building), 'gap' (silent).
export const LISTING_CHECKS = [
    {
        id: 'identity',
        label: 'Name & address',
        status: 'match',
        listingSays: `${OTA_LISTING.name} — 3101 Sage Rd, Houston, 77056`,
        onSite: 'Same building. The garage door is still signed “PARC HOTEL”, which is what confuses arrivals.'
    },
    {
        id: 'hours',
        label: 'Check-in / check-out',
        status: 'match',
        listingSays: `In ${OTA_LISTING.policy.checkIn} · out ${OTA_LISTING.policy.checkOut}`,
        onSite: 'Same hours the desk and the early check-in tool work from.'
    },
    {
        id: 'rate',
        label: 'Rate & rating',
        status: 'match',
        listingSays: `$${OTA_LISTING.price.from} from $${OTA_LISTING.price.was} + $${OTA_LISTING.price.taxes} taxes · ${OTA_LISTING.rating}★ from ${OTA_LISTING.ratingCount} ratings`,
        onSite:
            'Agrees — but every room type read “Sold Out” on the capture date, so this is a shown rate, not a bookable one.'
    },
    {
        id: 'phone',
        label: 'Phone',
        status: 'wrong',
        listingSays: `Only number on the page: ${OTA_LISTING.supportPhone} (OYO guest support)`,
        onSite:
            'The desk line, +1 (844) 266-5696, is nowhere on the listing. A guest who calls from the parking lot reaches an OYO call centre, not the building.'
    },
    {
        id: 'distance',
        label: 'Galleria distance',
        status: 'wrong',
        listingSays: '“just a 10-minute drive from the Galleria shopping mall”',
        // 0.256 mi straight line, from the pin in the listing URL
        // (29.73487, -95.4666) to The Galleria's OpenStreetMap entrance
        // (29.7379616, -95.4642783, 5085 Westheimer Rd).
        onSite:
            'The listing’s own pin is 0.26 mi from The Galleria’s mapped entrance on Westheimer — about a 2-minute drive, not 10. The copy sells the location short on the one thing the property is named after.'
    },
    {
        id: 'rooms',
        label: 'Room types',
        status: 'wrong',
        listingSays: '“Full bed with Twin”, “Queen Bed”, “2 Queen Beds”, each “150 sqft approx”, each tagged “King Sized Bed”',
        onSite:
            'The desk board sells 1BR Queen, 2-Queen, 2BR 2-Queen, Studio Queen and Accessible Queen suites; none of those names appear on the listing, and its “150 sqft approx” is the same figure for all three room types it sells.'
    },
    {
        id: 'amenities',
        label: 'Amenities',
        status: 'gap',
        listingSays: 'WiFi, AC, TV, pool, parking (laundry, CCTV and wheelchair access appear only in the description)',
        onSite:
            'The stay page deliberately defers to OYO for amenities rather than restating a list that can go stale.'
    }
];

export const LISTING_STATUS_LABEL = {
    match: 'Agrees',
    wrong: 'Wrong',
    gap: 'Missing'
};
