import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
    siteBaseUrl, guestRoomUrl, guestRequestUrl, arrivalUrl, guestStatementUrl
} from '../src/services/guestLinks.js';

function at(pathname, run) {
    globalThis.window = { location: { origin: 'https://oyo.theroyeffect.com', pathname } };
    try {
        return run();
    } finally {
        delete globalThis.window;
    }
}

test('guest links always point at the site root, never at the file the desk was opened in', () => {
    assert.equal(at('/', siteBaseUrl), 'https://oyo.theroyeffect.com/');
    assert.equal(at('/app.html', siteBaseUrl), 'https://oyo.theroyeffect.com/');
    assert.equal(at('/index.html', siteBaseUrl), 'https://oyo.theroyeffect.com/');
    // A project-pages sub-path survives; only the file name is dropped.
    assert.equal(at('/3101sage/', siteBaseUrl), 'https://oyo.theroyeffect.com/3101sage/');
    assert.equal(at('/3101sage/app.html', siteBaseUrl), 'https://oyo.theroyeffect.com/3101sage/');
});

test('a suite QR opens that suite, on every guest page', () => {
    const urls = at('/app.html', () => ({
        room: guestRoomUrl(11),
        garage: guestRoomUrl(107),
        request: guestRequestUrl(107),
        arrival: arrivalUrl(107),
        statement: guestStatementUrl('abc.def')
    }));

    assert.equal(urls.room, 'https://oyo.theroyeffect.com/#guest-room=11');
    assert.equal(urls.garage, 'https://oyo.theroyeffect.com/#guest-room=107');
    assert.equal(urls.request, 'https://oyo.theroyeffect.com/#request=107');
    assert.equal(urls.arrival, 'https://oyo.theroyeffect.com/arrival/?room=107');
    assert.equal(urls.statement, 'https://oyo.theroyeffect.com/#balance=abc.def');
});

test('the desk statement link shares the same base', async () => {
    const { statementUrl } = await import('../src/services/folioService.js');
    const url = at('/app.html', () => statementUrl({ room: 11, balance: 120, items: [] }));
    assert.match(url, /^https:\/\/oyo\.theroyeffect\.com\/#balance=/);
});
