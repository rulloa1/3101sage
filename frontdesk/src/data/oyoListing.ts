export const OYO_REAL_PHOTOS = {
  frontEntrance: '/assets/oyo/front_entrance_3101.jpg',
  exteriorSageRd: '/assets/oyo/exterior_sage_rd.jpg',
  courtyardPool: '/assets/oyo/courtyard_pool.jpg',
  courtyardPoolGarage: '/assets/oyo/courtyard_pool_garage.jpg',
  queenRoom: '/assets/oyo/queen_room.jpg',
  queenSuiteView: '/assets/oyo/queen_suite_view.jpg',
  frontDeskLobby: '/assets/oyo/front_desk_lobby.jpg',
  loungeLobby: '/assets/oyo/lounge_lobby.jpg',
} as const;

export interface OyoRoomCategory {
  id: string;
  name: string;
  size: string;
  amenities: string[];
  image: string;
  otaPrice: number;
  listPrice: number;
  taxesAndFees: number;
  discountLabel: string;
  otaStatus: 'Sold Out' | 'Available';
  matchingDirectTypes: string[];
}

export interface OyoLandmark {
  name: string;
  distance: string;
  icon: string;
}

export interface OyoRatingBucket {
  stars: number;
  pct: number;
}

export const OYO_LISTING = {
  propertyId: '90631',
  name: 'OYO Hotel & Apartments Houston Galleria',
  address: '3101 Sage Rd, Houston, Texas, 77056',
  hostingSince: '02 Dec 2019',
  coupleStaysBadge: '1,000+ couple stays as an OYO Host',
  rating: 3.7,
  ratingLabel: 'Good',
  ratingCount: 17,
  supportPhone: '+1 347-752-4172',
  checkInTime: '03:00 PM',
  checkOutTime: '11:00 AM',
  sourceDocument:
    '/assets/aistudio/www.oyorooms.com_us_90631__utm_source_Google_gmb_US_utm_medium_Organic_utm_campaign_US_HTN015_latitude_29.73487_longitude_-95.4666_locale_en.2026-12-06T00_48_01.606Z_ccc3e304.md',
  description:
    'Situated in the heart of Houston just a 10-minute drive from The Galleria shopping mall. Provides standardized amenities at the best value with a swimming pool, parking facility, 24/7 CCTV security, wheelchair accessibility, and on-site laundry service.',
  photos: [
    {
      url: OYO_REAL_PHOTOS.exteriorSageRd,
      caption: 'OYO Hotel & Apartments Houston Galleria — 3101 Sage Rd Front Exterior',
    },
    {
      url: OYO_REAL_PHOTOS.courtyardPool,
      caption: '3101 Sage Rd — Courtyard Swimming Pool & Waterfall',
    },
    {
      url: OYO_REAL_PHOTOS.queenRoom,
      caption: 'OYO #90631 — Guest Room with Window & Flat-Screen TV',
    },
    {
      url: OYO_REAL_PHOTOS.frontDeskLobby,
      caption: '24/7 Front Desk & Reception — 3101 Sage Rd',
    },
    {
      url: OYO_REAL_PHOTOS.courtyardPoolGarage,
      caption: 'Courtyard Pool View — Sage Suites & Multi-Level Garage Wing',
    },
    {
      url: OYO_REAL_PHOTOS.queenSuiteView,
      caption: 'OYO #90631 — Freshly Prepared Queen Room with Smart Door Lock',
    },
    {
      url: OYO_REAL_PHOTOS.frontEntrance,
      caption: 'Main Front Office Entrance — 3101 Sage Rd',
    },
    {
      url: OYO_REAL_PHOTOS.loungeLobby,
      caption: 'Guest Lounge & Waiting Area — OYO Houston Galleria',
    },
  ],
  amenities: [
    { label: 'King Sized Bed', icon: 'king_bed' },
    { label: 'Air Conditioning', icon: 'ac_unit' },
    { label: 'Free Wi-Fi', icon: 'wifi' },
    { label: 'Swimming Pool', icon: 'pool' },
    { label: 'Flat-Screen TV', icon: 'tv' },
    { label: 'Parking Facility', icon: 'local_parking' },
    { label: 'CCTV Cameras', icon: 'videocam' },
    { label: 'Wheelchair Accessible', icon: 'accessible' },
    { label: 'Laundry Service', icon: 'local_laundry_service' },
    { label: 'Fire Extinguisher', icon: 'fire_extinguisher' },
  ],
  landmarks: [
    { name: 'The Galleria Shopping Mall', distance: '10 min drive', icon: 'shopping_bag' },
    { name: 'Houston Zoo', distance: '6 miles', icon: 'pets' },
    { name: 'Hermann Park', distance: '6 miles', icon: 'park' },
    { name: 'Houston Museum of Natural Science', distance: '6 miles', icon: 'museum' },
    { name: 'Discovery Green', distance: '7 miles', icon: 'landscape' },
    { name: 'William P. Hobby Airport (HOU)', distance: '15 miles', icon: 'flight' },
    { name: 'Space Center Houston', distance: '29 miles', icon: 'rocket_launch' },
  ] as OyoLandmark[],
  roomCategories: [
    {
      id: 'full-twin',
      name: 'Full Bed with Twin',
      size: '150 sqft approx',
      amenities: ['TV', 'AC', 'King Sized Bed'],
      image: OYO_REAL_PHOTOS.queenRoom,
      otaPrice: 132,
      listPrice: 188,
      taxesAndFees: 22,
      discountLabel: '29% off',
      otaStatus: 'Sold Out',
      matchingDirectTypes: ['Studio Queen Suite', '1BR Queen Suite'],
    },
    {
      id: 'queen',
      name: 'Queen Bed',
      size: '150 sqft approx',
      amenities: ['AC', 'King Sized Bed', 'TV'],
      image: OYO_REAL_PHOTOS.queenSuiteView,
      otaPrice: 132,
      listPrice: 188,
      taxesAndFees: 22,
      discountLabel: '29% off',
      otaStatus: 'Sold Out',
      matchingDirectTypes: ['1BR Queen Suite', 'Accessible Queen Suite'],
    },
    {
      id: 'two-queen',
      name: '2 Queen Beds',
      size: '150 sqft approx',
      amenities: ['AC', 'King Sized Bed', 'TV'],
      image: OYO_REAL_PHOTOS.courtyardPool,
      otaPrice: 132,
      listPrice: 188,
      taxesAndFees: 22,
      discountLabel: '29% off',
      otaStatus: 'Sold Out',
      matchingDirectTypes: ['2-Queen Suite', '2BR 2-Queen Suite'],
    },
  ] as OyoRoomCategory[],
  ratingBreakdown: [
    { stars: 5, pct: 28 },
    { stars: 4, pct: 28 },
    { stars: 3, pct: 14 },
    { stars: 2, pct: 14 },
    { stars: 1, pct: 14 },
  ] as OyoRatingBucket[],
  featuredReview: {
    author: 'Kandace Alexander',
    date: '11 Apr 2026',
    stars: 5,
    quote:
      'The main thing that really matters to me nowadays is safety. Best experience to be able to have dinner, be in the Galleria, go to a club, and have security all at the same time that makes you feel safe — 10 out of 10 for me. I will definitely be staying again.',
  },
  idPolicy:
    "Guests must present valid photo identification at check-in (Driver's license, DMV state photo ID, government-issued passport, or US government-issued ID). A credit card, debit card, or cash deposit may be required for incidental charges. For self check-in, ID verification is completed digitally prior to arrival.",
};
