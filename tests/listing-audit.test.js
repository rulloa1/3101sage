// Pins the numbers the audit tab prints, so a quiet edit to a captured listing
// fails a test instead of shipping a card that disagrees with its own source.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
    LISTINGS,
    LISTING_STATUS_LABEL,
    GALLERIA_DISTANCE_MI,
    GALLERIA_FIX_COPY,
    REVIEW_SPLIT,
    REVIEW_SPLIT_TOTAL,
    REVIEW_SPLIT_COPY,
    RATING_SNAPSHOTS,
    PROPERTY_PIN,
    GALLERIA_PIN
} from '../src/constants/otaListing.js';

const byId = (id) => LISTINGS.find((listing) => listing.id === id);
const dollars = (text) => Number(String(text).replace(/[^0-9.]/g, ''));
const tile = (listing, label) => listing.tiles.find((item) => item.label === label);
const check = (listing, id) => listing.checks.find((item) => item.id === id);

test('the audit still covers OYO, Booking.com and Expedia', () => {
    assert.deepEqual(LISTINGS.map((listing) => listing.id), ['oyo', 'booking', 'expedia']);
    assert.deepEqual(LISTINGS.map((listing) => listing.brand), ['OYO', 'Booking.com', 'Expedia']);
});

test('OYO keeps the price it was captured with, and the total adds up', () => {
    const oyo = byId('oyo');
    const price = tile(oyo, 'OTA price');

    assert.equal(dollars(price.value), 132);
    assert.equal(price.sub, '$154 after taxes ($188 base)');
    // $132 night + $22 taxes & fee is the $154 the listing showed.
    assert.equal(dollars(price.value) + 22, dollars(price.sub.match(/\$154/)[0]));
    assert.equal(dollars(price.sub.match(/\$188/)[0]), 188);
    assert.equal(price.warn, 'Sold out on capture date');
});

test('OYO keeps its rating, review count, hours and snapshot date', () => {
    const oyo = byId('oyo');

    assert.equal(tile(oyo, 'Guest rating').value, '3.7');
    assert.equal(tile(oyo, 'Guest rating').sub, '17 ratings · Good');
    assert.equal(tile(oyo, 'Hours policy').value, 'Check-in: 3:00 PM');
    assert.equal(tile(oyo, 'Hours policy').sub, 'Checkout: 11:00 AM');
    assert.equal(oyo.capturedAt, '2026-12-06');
    assert.match(oyo.sourceUrl, /^https:\/\/www\.oyorooms\.com\/us\/90631\//);
});

test('OYO keeps the three room names and their stated size', () => {
    const rooms = tile(byId('oyo'), 'Room types as listed');

    assert.deepEqual(rooms.items.map((item) => item.name), ['Full bed with Twin', 'Queen Bed', '2 Queen Beds']);
    assert.deepEqual([...new Set(rooms.items.map((item) => item.size))], ['150 sq ft approx']);
});

test('the Galleria distance is computed from the two stored pins, not typed in', () => {
    assert.deepEqual(PROPERTY_PIN, { lat: 29.73487, lon: -95.4666 });
    assert.deepEqual(GALLERIA_PIN, { lat: 29.7379616, lon: -95.4642783 });
    assert.equal(GALLERIA_DISTANCE_MI, 0.26);
    assert.match(check(byId('oyo'), 'distance').onSite, /is 0\.26 mi from The Galleria/);
});

test('the remediation ask quotes the measured distance, not a remembered one', () => {
    // The clause the owner forwards to the OYO account manager.
    assert.match(
        GALLERIA_FIX_COPY,
        /^replace “a 10-minute drive from the Galleria” with the measured \d+\.\d+ mi$/
    );

    // The number asked for is the number the card measures, from the two pins.
    const quoted = Number(GALLERIA_FIX_COPY.match(/measured (\d+\.\d+) mi/)[1]);
    assert.equal(quoted, GALLERIA_DISTANCE_MI);
    assert.match(check(byId('oyo'), 'distance').onSite, new RegExp(`${GALLERIA_DISTANCE_MI} mi`));

    // And the plan renders that constant rather than typing a distance again.
    const auditView = readFileSync(new URL('../src/components/AuditView.jsx', import.meta.url), 'utf8');
    assert.match(auditView, /\{GALLERIA_FIX_COPY\}/);
    assert.ok(!/half[- ]mile/i.test(auditView), 'the plan drifted back to a distance nobody measured');
});

test('the memo quotes the captured scores and an at-most review split', () => {
    // Each count is the listing's own, and the total is their sum — an upper bound.
    assert.deepEqual(REVIEW_SPLIT.map((entry) => entry.reviews), [17, 17, 188]);
    assert.equal(REVIEW_SPLIT_TOTAL, REVIEW_SPLIT.reduce((sum, entry) => sum + entry.reviews, 0));
    assert.equal(REVIEW_SPLIT_TOTAL, 222);

    // The one line the memo prints has to stay hedged, and name all three.
    assert.match(REVIEW_SPLIT_COPY, /^At most 222 public reviews/);
    assert.match(REVIEW_SPLIT_COPY, /17 OYO, 17 Booking\.com, 188 Expedia/);
    assert.match(REVIEW_SPLIT_COPY, /no listing shows another's reviews/);

    // Scores keep the scale each listing prints, and its own word for a review.
    assert.deepEqual(RATING_SNAPSHOTS.map((entry) => `${entry.score}/${entry.scale}`), ['3.7/5', '4.3/10', '4.8/10']);
    assert.deepEqual(RATING_SNAPSHOTS.map((entry) => entry.countWord), ['ratings', 'reviews', 'reviews']);
    assert.deepEqual([...new Set(RATING_SNAPSHOTS.map((entry) => entry.capturedAt))], ['2026-12-06']);

    // The memo renders those constants instead of restating an older figure.
    const memo = readFileSync(new URL('../src/components/ExecutiveMemoModal.jsx', import.meta.url), 'utf8');
    assert.match(memo, /\{scoreList\}/);
    assert.match(memo, /\{REVIEW_SPLIT_COPY\}/);
    assert.ok(!/3\.7&#9733;|3\.7★|3 pins/.test(memo), 'the memo drifted back to its old score or pin count');
});

test('every listing carries a source, a capture date and valid checks', () => {
    for (const listing of LISTINGS) {
        assert.ok(listing.name && listing.brand, `${listing.id} needs a name and brand`);
        assert.match(listing.sourceUrl, /^https:\/\/.+/, `${listing.id} needs an https source`);
        assert.match(listing.capturedAt, /^\d{4}-\d{2}-\d{2}$/, `${listing.id} needs an ISO capture date`);
        assert.equal(listing.tiles.length, 4, `${listing.id} shows four fact tiles`);

        const ids = listing.checks.map((item) => item.id);
        assert.equal(new Set(ids).size, ids.length, `${listing.id} has duplicate check ids`);
        assert.ok(listing.checks.length >= 4, `${listing.id} should carry its own checks`);

        for (const item of listing.checks) {
            assert.ok(LISTING_STATUS_LABEL[item.status], `${listing.id}/${item.id} has an unknown status`);
            assert.ok(item.label && item.listingSays && item.onSite, `${listing.id}/${item.id} is missing copy`);
        }
    }
});

test('the two called-out contradictions stay audited', () => {
    const booking = byId('booking');
    const expedia = byId('expedia');

    // Booking.com still sells the old name and withholds the phone.
    assert.equal(tile(booking, 'Phone').value, 'Not shown');
    assert.match(check(booking, 'identity').listingSays, /Stellar Stay Houston/);
    assert.deepEqual(booking.checks.find((item) => item.id === 'identity').status, 'wrong');

    // Expedia still tells guests there is no after-hours check-in.
    assert.match(check(expedia, 'afterhours').listingSays, /doesn’t offer after-hours check-in/);
    assert.equal(check(expedia, 'afterhours').status, 'wrong');
    assert.equal(tile(expedia, 'Front desk').value, '8:00 AM – 2:00 AM');
});

test('the Booking review check claims only a matching count, never a shared set', () => {
    const rating = check(byId('booking'), 'rating');
    const copy = `${rating.listingSays} ${rating.onSite}`;

    // 4.3 / 10 still contradicts the 3.7 / 5 OYO shows, so the check stays red.
    assert.equal(rating.status, 'wrong');

    // What the card is allowed to say: both pages print 17, and nothing more.
    assert.match(copy, /Booking\.com shows 17 reviews/);
    assert.match(copy, /both counts are 17/);

    // The hedge has to survive: neither page proves the reviews are the same stays.
    assert.match(copy, /neither page says the reviews are the same stays/);
    assert.match(copy, /not a shared review pool/);

    // The phrases that drifted before — one review set shown on two channels.
    for (const claim of [
        'the same 17',
        'same 17 ratings',
        'these 17 reviews',
        'those same reviews',
        'the same reviews',
        'identical reviews',
        'one set of reviews'
    ]) {
        assert.ok(
            !copy.toLowerCase().includes(claim),
            `Booking review copy drifted back to "${claim}"`
        );
    }

    // "shared review" may appear once, inside the denial and nowhere else.
    assert.equal((copy.match(/shared review/gi) || []).length, 1);
});
