// Every QR code and guest link the desk produces points at this site, with the
// suite number in the URL fragment (the only part a static host never sees).
//
// The base is the directory the app is served from, not the current file:
// opening the desk at /app.html must still print /#guest-room=11, never
// /app.html#guest-room=11, so a scanned code lands on the canonical page. A
// GitHub Pages project path (/repo/) keeps working because only the file name
// is dropped.

export function siteBaseUrl() {
    const { origin, pathname } = window.location;
    return `${origin}${String(pathname || '/').replace(/[^/]*$/, '')}`;
}

export function guestRoomUrl(roomId) {
    return `${siteBaseUrl()}#guest-room=${encodeURIComponent(String(roomId))}`;
}

export function guestRequestUrl(roomId) {
    return `${siteBaseUrl()}#request=${encodeURIComponent(String(roomId))}`;
}

// The after-hours arrival page a room card's code opens.
export function arrivalUrl(roomId) {
    return `${siteBaseUrl()}arrival/?room=${encodeURIComponent(String(roomId))}`;
}

// The balance pages are signed links; the caller passes the encoded fragment.
export function guestStatementUrl(fragment) {
    return `${siteBaseUrl()}#balance=${fragment}`;
}
