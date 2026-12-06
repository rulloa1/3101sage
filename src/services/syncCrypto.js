// PRIVATE SYNC CHANNEL — pure WebCrypto, runs in the browser and in Node tests.
//
// ntfy.sh topics are readable by anyone who knows the name, and the public
// topic's name ships in this public repo and in the site bundle. So staff
// state (rooms, cash folios with guest names, the checkout log) never goes
// there. It goes to a second topic whose name, and the AES-GCM key that seals
// every message on it, are both derived from the staff access key every
// staff device already enters once (see whatsappService.getStaffKey). No new
// secret to distribute; rotating STAFF_API_KEY rotates the channel too.
//
// The public topic stays as an inbound-only doorbell: content-free pings
// from the WhatsApp worker ("something changed, refetch over the authed API")
// and requests from the guest flyer page, which has no key.

export const PUBLIC_TOPIC = 'roomsync_3101_sage_operations_v2';

// The only message types a dashboard accepts from the public topic. Anything
// else seen there is ignored, so nobody can push room or ledger changes into
// the dashboard by posting to a topic whose name is public.
export const PUBLIC_INBOUND_TYPES = new Set(['GUEST_REQUEST', 'WHATSAPP_UPDATED', 'RESERVATIONS_UPDATED']);

// Message types that are sent over the public topic. GUEST_REQUEST is posted
// by a guest's phone, which has no staff key; it carries a room number, a
// request type and an optional note the guest typed, never a name or phone.
export const PUBLIC_OUTBOUND_TYPES = new Set(['GUEST_REQUEST']);

const enc = new TextEncoder();
const dec = new TextDecoder();

function subtle() {
    const c = globalThis.crypto;
    if (!c || !c.subtle) throw new Error('WebCrypto unavailable');
    return c.subtle;
}

function toHex(buf) {
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
}

function toB64(bytes) {
    let s = '';
    const arr = new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i += 0x8000) s += String.fromCharCode(...arr.subarray(i, i + 0x8000));
    return btoa(s);
}

function fromB64(str) {
    const s = atob(str);
    const out = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
    return out;
}

async function pipeThrough(bytes, stream) {
    const out = new Blob([bytes]).stream().pipeThrough(stream);
    return new Uint8Array(await new Response(out).arrayBuffer());
}

const canCompress = typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';

// Returns { topic, key } for a staff key, or null without one.
export async function deriveSyncChannel(staffKey) {
    const secret = typeof staffKey === 'string' ? staffKey.trim() : '';
    if (!secret) return null;
    const s = subtle();
    const topicHash = await s.digest('SHA-256', enc.encode(`roomsync-topic-v1:${secret}`));
    const base = await s.importKey('raw', enc.encode(secret), 'HKDF', false, ['deriveKey']);
    const key = await s.deriveKey(
        { name: 'HKDF', hash: 'SHA-256', salt: enc.encode('roomsync-sync-v1'), info: enc.encode('aes-gcm-256') },
        base,
        { name: 'AES-GCM', length: 256 },
        false,
        ['encrypt', 'decrypt']
    );
    return { topic: `roomsync_${toHex(topicHash).slice(0, 32)}`, key };
}

// Payload object -> JSON string safe to post to ntfy. gzip first when the
// runtime has it: a full 88-room snapshot is otherwise far past ntfy's 4 KB
// message limit, where ntfy turns it into a file attachment.
export async function sealPayload(channel, payload) {
    let bytes = enc.encode(JSON.stringify(payload));
    let z = 0;
    if (canCompress) {
        bytes = await pipeThrough(bytes, new CompressionStream('gzip'));
        z = 1;
    }
    const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
    const ct = await subtle().encrypt({ name: 'AES-GCM', iv }, channel.key, bytes);
    return JSON.stringify({ v: 1, z, iv: toB64(iv), ct: toB64(ct) });
}

// ntfy message text -> payload object, or null if it is not ours / tampered.
export async function openPayload(channel, text) {
    try {
        const env = JSON.parse(text);
        if (!env || env.v !== 1 || typeof env.iv !== 'string' || typeof env.ct !== 'string') return null;
        let bytes = new Uint8Array(await subtle().decrypt({ name: 'AES-GCM', iv: fromB64(env.iv) }, channel.key, fromB64(env.ct)));
        if (env.z === 1) {
            if (!canCompress) return null;
            bytes = await pipeThrough(bytes, new DecompressionStream('gzip'));
        }
        return JSON.parse(dec.decode(bytes));
    } catch (e) {
        return null;
    }
}

// Public-topic message text -> a payload with only the fields that type may
// carry, or null. Guest requests keep room, type, label and note; worker
// pings keep nothing but their type.
export function readPublicMessage(text) {
    let data;
    try {
        data = JSON.parse(text);
    } catch (e) {
        return null;
    }
    if (!data || typeof data !== 'object' || !PUBLIC_INBOUND_TYPES.has(data.type)) return null;
    if (data.type === 'GUEST_REQUEST') {
        const roomId = Number(data.roomId);
        if (!Number.isFinite(roomId)) return null;
        return {
            type: 'GUEST_REQUEST',
            id: typeof data.id === 'string' ? data.id.slice(0, 64) : undefined,
            roomId,
            requestType: typeof data.requestType === 'string' ? data.requestType.slice(0, 32) : '',
            label: typeof data.label === 'string' ? data.label.slice(0, 60) : '',
            note: typeof data.note === 'string' ? data.note.slice(0, 280) : '',
            requestTimestamp: Number(data.requestTimestamp) > 0 ? Number(data.requestTimestamp) : Date.now(),
            senderId: typeof data.senderId === 'string' ? data.senderId : undefined
        };
    }
    return { type: data.type };
}
