// The staff access key: the password for the Cloudflare Worker that relays
// live sync and WhatsApp. It is NOT in the code or the build (the repo and the
// site are public): each device enters it once and it is kept in that
// browser's localStorage. Anyone on the device can remove it (Lock).
//
// The storage name predates sync moving onto the Worker; it is kept so
// devices that already entered the key for WhatsApp don't have to again.
const KEY_STORAGE = 'roomsync_whatsapp_staff_key';
const listeners = new Set();

export function getStaffKey() {
    try {
        return localStorage.getItem(KEY_STORAGE) || '';
    } catch (e) {
        return '';
    }
}

export function setStaffKey(key) {
    try {
        if (key) localStorage.setItem(KEY_STORAGE, key.trim());
        else localStorage.removeItem(KEY_STORAGE);
    } catch (e) {}
    listeners.forEach((fn) => fn(getStaffKey()));
}

// Called whenever the key is saved or removed on this device.
export function onStaffKeyChange(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
}
