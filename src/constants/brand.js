import oyoLogo from '../../assets/oyo-logo.png';

// Importing through Vite gives a hashed, base-aware URL in production builds.
// A hardcoded "assets/oyo-logo.png" 404s once the app is deployed.
export const OYO_LOGO = oyoLogo;

export const OYO_LISTING_URL =
    'https://www.oyorooms.com/us/90631/?latitude=29.73487&longitude=-95.4666&locale=en';

export const OYO_US_PORTAL = 'https://www.oyorooms.com/us/';

// ---- Brand switch -----------------------------------------------------------
// The property is leaving OYO. Until the franchise agreement is ended, every
// guest-facing screen keeps the OYO identity (switching early can breach the
// agreement). On cut-over day, set in the build environment:
//   VITE_BRAND_MODE=independent
//   VITE_PROPERTY_NAME="Thirty-One Sage Hotel & Suites"   (the confirmed name)
//   VITE_CARD_DESCRIPTOR="THIRTYONE SAGE HOUSTON"          (exactly as the processor shows it)
//   VITE_BOOKING_URL=https://...                           (the new direct booking engine)
// and rebuild. Nothing else in the app needs to change.
const ENV = (typeof import.meta !== 'undefined' && import.meta.env) || {};

export const BRAND_MODE = ENV.VITE_BRAND_MODE === 'independent' ? 'independent' : 'oyo';
export const IS_OYO = BRAND_MODE === 'oyo';

const INDEPENDENT_NAME = (ENV.VITE_PROPERTY_NAME || '3101 Sage Hotel & Suites').trim();

export const PROPERTY = {
    // The property's name as OYO lists it (oyorooms.com/us/90631). RoomSync
    // Pro is the name of this software, not of the hotel. After the cutover
    // (VITE_BRAND_MODE=independent) both names follow the new brand.
    name: IS_OYO ? 'OYO Hotel & Apartments Houston Galleria' : INDEPENDENT_NAME,
    shortName: IS_OYO ? 'OYO Houston Galleria' : INDEPENDENT_NAME,
    crossStreets: 'Sage & Richmond',
    oyoId: 90631,
    address: '3101 Sage Rd',
    city: 'Houston, TX 77056',
    checkIn: '3:00 PM',
    checkOut: '11:00 AM',
    wifi: 'Sage_Guest_Free',
    wifiPassword: 'galleria3101',
    deskPhone: '+1 (844) 266-5696'
};

function initialsOf(name) {
    const words = name.replace(/[^A-Za-z0-9 ]/g, ' ').split(/\s+/).filter(w => w && !['and', 'the', 'of'].includes(w.toLowerCase()));
    return words.slice(0, 2).map(w => w[0].toUpperCase()).join('') || 'S';
}

export const BRAND = IS_OYO
    ? {
        mode: 'oyo',
        name: 'OYO',
        fullName: PROPERTY.name,
        tag: `OYO #${PROPERTY.oyoId}`,
        logo: oyoLogo,
        initials: 'OYO',
        cardDescriptor: ENV.VITE_CARD_DESCRIPTOR || 'PARC HOTEL / STELLAR STAY / OYO 90631',
        listingUrl: OYO_LISTING_URL,
        listingLabel: 'OYO listing'
    }
    : {
        mode: 'independent',
        name: INDEPENDENT_NAME,
        fullName: INDEPENDENT_NAME,
        tag: `${PROPERTY.address} · Houston`,
        logo: ENV.VITE_LOGO_URL || null,
        initials: initialsOf(INDEPENDENT_NAME),
        cardDescriptor: ENV.VITE_CARD_DESCRIPTOR || INDEPENDENT_NAME.toUpperCase(),
        listingUrl: ENV.VITE_BOOKING_URL || null,
        listingLabel: 'Booking page'
    };
// The address line shown under the property name across the app. The cross
// streets are left off on purpose (owner's call, 2026-12-06); they stay in
// PROPERTY.crossStreets for the public stay page.
export const LOCATION_LINE = `${PROPERTY.address} · Houston`;
