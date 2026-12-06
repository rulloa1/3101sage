// What each OTA listing said on the date it was read, checked against what the
// building and this app know.
//
// Nothing here is a live feed. The pages are public and change without notice
// (name, rate, rating, sold-out state, room names), so every card prints the
// capture date next to the numbers. Re-read a listing and update its entry when
// the owner asks for a fresh audit — `tests/listing-audit.test.js` pins the OYO
// figures so a quiet edit to them fails a test instead of shipping.
const EARTH_RADIUS_MI = 3958.8;

// The pin inside the OYO listing URL, and the mall's own pin on OpenStreetMap.
export const PROPERTY_PIN = { lat: 29.73487, lon: -95.4666 };
export const GALLERIA_PIN = { lat: 29.7379616, lon: -95.4642783 };

function milesBetween(a, b) {
    const toRad = (deg) => (deg * Math.PI) / 180;
    const dLat = toRad(b.lat - a.lat);
    const dLon = toRad(b.lon - a.lon);
    const h = Math.sin(dLat / 2) ** 2
        + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
    return 2 * EARTH_RADIUS_MI * Math.asin(Math.sqrt(h));
}

// 0.26 mi straight line. The card prints this number, so it cannot drift from
// the two pins above without the wording changing with it.
export const GALLERIA_DISTANCE_MI = Number(milesBetween(PROPERTY_PIN, GALLERIA_PIN).toFixed(2));

// The one clause in the remediation plan that asks the owner to correct the
// listing's “10-minute drive”. Built from the same number the card prints, so
// the ask cannot quote a distance the audit never measured.
export const GALLERIA_FIX_COPY = `replace “a 10-minute drive from the Galleria” with the measured ${GALLERIA_DISTANCE_MI} mi`;

export const LISTING_STATUS_LABEL = {
    match: 'Agrees',
    wrong: 'Wrong',
    gap: 'Missing'
};

const OYO = {
    id: 'oyo',
    brand: 'OYO',
    name: 'OYO Hotel & Apartments Houston Galleria',
    subtitle: 'Property #90631 · C77027',
    sourceUrl: 'https://www.oyorooms.com/us/90631/?latitude=29.73487&longitude=-95.4666&locale=en',
    sourceLabel: 'oyorooms.com/us/90631',
    capturedAt: '2026-12-06',
    tiles: [
        {
            label: 'OTA price',
            value: '$132',
            unit: '/ night',
            tone: 'rose',
            sub: '$154 after taxes ($188 base)',
            warn: 'Sold out on capture date'
        },
        {
            label: 'Guest rating',
            value: '3.7',
            unit: '/ 5.0',
            tone: 'amber',
            sub: '17 ratings · Good'
        },
        {
            label: 'Hours policy',
            value: 'Check-in: 3:00 PM',
            tone: 'plain',
            sub: 'Checkout: 11:00 AM'
        },
        {
            label: 'Room types as listed',
            items: [
                { name: 'Full bed with Twin', size: '150 sq ft approx' },
                { name: 'Queen Bed', size: '150 sq ft approx' },
                { name: '2 Queen Beds', size: '150 sq ft approx' }
            ],
            foot: 'As named on the listing'
        }
    ],
    checks: [
        {
            id: 'identity',
            label: 'Name & address',
            status: 'match',
            listingSays: 'OYO Hotel & Apartments Houston Galleria — 3101 Sage Rd, Houston, 77056',
            onSite: 'Same building. The garage door is still signed “PARC HOTEL”, which is what confuses arrivals.'
        },
        {
            id: 'hours',
            label: 'Check-in / check-out',
            status: 'match',
            listingSays: 'In 3:00 PM · out 11:00 AM',
            onSite: 'Same hours the desk and the early check-in tool work from.'
        },
        {
            id: 'rate',
            label: 'Rate & rating',
            status: 'match',
            listingSays: '$132 from $188 + $22 taxes · 3.7★ from 17 ratings',
            onSite: 'Agrees — but every room type read “Sold Out” on the capture date, so this is a shown rate, not a bookable one.'
        },
        {
            id: 'phone',
            label: 'Phone',
            status: 'wrong',
            listingSays: 'Only number on the page: +1 347-752-4172 (OYO guest support)',
            onSite: 'The desk line, +1 (844) 266-5696, is nowhere on the listing. A guest who calls from the parking lot reaches an OYO call centre, not the building.'
        },
        {
            id: 'distance',
            label: 'Galleria distance',
            status: 'wrong',
            listingSays: '“just a 10-minute drive from the Galleria shopping mall”',
            onSite: `The listing’s own pin is ${GALLERIA_DISTANCE_MI} mi from The Galleria’s mapped entrance on Westheimer — about a 2-minute drive, not 10. The copy sells the location short on the one thing the property is named after.`
        },
        {
            id: 'rooms',
            label: 'Room types',
            status: 'wrong',
            listingSays: '“Full bed with Twin”, “Queen Bed”, “2 Queen Beds”, each “150 sqft approx”, each tagged “King Sized Bed”',
            onSite: 'The desk board sells 1BR Queen, 2-Queen, 2BR 2-Queen, Studio Queen and Accessible Queen suites; none of those names appear on the listing, and its “150 sqft approx” is the same figure for all three room types it sells.'
        },
        {
            id: 'amenities',
            label: 'Amenities',
            status: 'gap',
            listingSays: 'WiFi, AC, TV, pool, parking (laundry, CCTV and wheelchair access appear only in the description)',
            onSite: 'The stay page deliberately defers to OYO for amenities rather than restating a list that can go stale.'
        }
    ]
};

const BOOKING = {
    id: 'booking',
    brand: 'Booking.com',
    name: 'Stellar Stay Houston, TX Near Galleria',
    subtitle: 'booking.com/hotel/us/galleria-parc-amp-apartment',
    sourceUrl: 'https://www.booking.com/hotel/us/galleria-parc-amp-apartment.html',
    sourceLabel: 'booking.com/hotel/us/galleria-parc-amp-apartment',
    capturedAt: '2026-12-06',
    tiles: [
        {
            label: 'Guest rating',
            value: '4.3',
            unit: '/ 10',
            tone: 'amber',
            sub: '17 reviews · “Disappointing”'
        },
        {
            label: 'Hours policy',
            value: 'Check-in: from 3:00 PM',
            tone: 'plain',
            sub: 'Check-out: until 11:00 AM'
        },
        {
            label: 'Phone',
            value: 'Not shown',
            tone: 'rose',
            sub: 'Withheld until after booking',
            warn: 'No number before you pay'
        },
        {
            label: 'Room types as listed',
            items: [
                { name: 'One Budget Queen Bed', size: '1 queen bed' },
                { name: 'One Deluxe Queen Bed', size: '1 queen bed' },
                { name: 'Deluxe 2 Queen Beds', size: '2 queen beds, × 4' }
            ],
            foot: 'As named on the listing'
        }
    ],
    checks: [
        {
            id: 'identity',
            label: 'Name & address',
            status: 'wrong',
            listingSays: '“Stellar Stay Houston, TX Near Galleria” — 3101 Sage Road, Houston, TX 77056',
            onSite: 'The address is right and the name is the old one. “OYO Rooms” appears only as the chain label at the bottom, so a guest who books here is looking for a Stellar Stay sign.'
        },
        {
            id: 'hours',
            label: 'Check-in / check-out',
            status: 'match',
            listingSays: 'Check-in from 3:00 PM · check-out until 11:00 AM',
            onSite: 'Same hours the desk works from.'
        },
        {
            id: 'phone',
            label: 'Phone',
            status: 'wrong',
            listingSays: 'No number before booking — “all of the property’s details, including telephone and address, are provided in your booking confirmation”',
            onSite: 'The desk line, +1 (844) 266-5696, is only in the confirmation e-mail. A guest lost on Sage Rd before check-in has nothing to call.'
        },
        {
            id: 'rooms',
            label: 'Room types',
            status: 'wrong',
            listingSays: '“One Budget Queen Bed”, “One Deluxe Queen Bed”, “Deluxe 2 Queen Beds”',
            onSite: 'None of those names match the desk board’s suite types, and none of the three names on the OYO 90631 listing appear here either.'
        },
        {
            id: 'rating',
            label: 'Review score',
            status: 'wrong',
            listingSays: '4.3 / 10, “Disappointing”, from 17 reviews',
            onSite: 'OYO 90631 shows 17 ratings at 3.7 / 5, “Good”. Booking.com shows 17 reviews as well, and both counts are 17 — but neither page says the reviews are the same stays, so treat this as a matching count, not a shared review pool.'
        }
    ]
};

const EXPEDIA = {
    id: 'expedia',
    brand: 'Expedia',
    name: 'OYO Hotel & Apartments Houston Galleria',
    subtitle: 'expedia.com · property h1676587',
    sourceUrl: 'https://www.expedia.com/Houston-Hotels-OYO-Hotel-Apartments-Houston-Galleria.h1676587.Hotel-Information',
    sourceLabel: 'expedia.com · h1676587',
    capturedAt: '2026-12-06',
    tiles: [
        {
            label: 'Guest rating',
            value: '4.8',
            unit: '/ 10',
            tone: 'amber',
            sub: '188 reviews'
        },
        {
            label: 'Hours policy',
            value: 'Check-in: 3:00 PM',
            tone: 'plain',
            sub: 'Until midnight · out by 11:00 AM'
        },
        {
            label: 'Front desk',
            value: '8:00 AM – 2:00 AM',
            tone: 'rose',
            sub: '“Front desk staffed during limited hours”',
            warn: 'Listing says no after-hours check-in'
        },
        {
            label: 'Room types as listed',
            items: [],
            emptyText: 'Hidden until dates are chosen',
            foot: 'Not in the captured page'
        }
    ],
    checks: [
        {
            id: 'identity',
            label: 'Name & address',
            status: 'match',
            listingSays: 'OYO Hotel & Apartments Houston Galleria · property class 2',
            onSite: 'The right brand name. Neither the street address nor a phone number appears on the page without picking dates.'
        },
        {
            id: 'hours',
            label: 'Check-in / check-out',
            status: 'match',
            listingSays: 'Check-in starts 3:00 PM (until midnight) · check-out before 11:00 AM',
            onSite: 'Same hours the desk works from, with a $25 early check-in fee that matches the desk’s own.'
        },
        {
            id: 'afterhours',
            label: 'After-hours arrivals',
            status: 'wrong',
            listingSays: '“The front desk is open daily from 8:00 AM - 2:00 AM … This property doesn’t offer after-hours check-in”',
            onSite: 'The door page exists because guests arrive after the desk closes. A guest who reads this listing is told there is no way in, which is the opposite of what the QR sign promises.'
        },
        {
            id: 'phone',
            label: 'Phone',
            status: 'gap',
            listingSays: 'No phone number in the captured page',
            onSite: 'The desk line, +1 (844) 266-5696, is not on the listing either — nobody to call from the driveway.'
        },
        {
            id: 'rooms',
            label: 'Room types',
            status: 'gap',
            listingSays: 'Room list is hidden until dates are selected',
            onSite: 'Nothing to compare on the captured page. The names shown on Booking.com and OYO 90631 do not appear anywhere here.'
        }
    ]
};

export const LISTINGS = [OYO, BOOKING, EXPEDIA];
