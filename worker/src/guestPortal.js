const lifetime = 7 * 24 * 60 * 60;
const portalKey = (room) => `portal:${room}`;

export async function guestPortal(request, env, room, staff, json) {
    if (!/^\d{1,5}$/.test(room)) return json({ error: 'Invalid suite' }, 400);
    const kv = env.WHATSAPP_KV;
    if (!kv) return json({ error: 'Guest portal unavailable' }, 503);
    const key = portalKey(room);
    const portal = await kv.get(key, 'json');
    const active = portal && portal.expires > Date.now();
    const credential = request.headers.get('Authorization');
    if (!staff && (!active || credential !== `Bearer ${portal.token}`)) {
        return json({ error: 'This guest link has expired or is invalid.' }, 401);
    }

    const query = new URL(request.url).searchParams;
    const action = query.get('action');
    if (staff && request.method === 'POST' && action !== 'issue' && query.get('thread') !== portal?.token) {
        return json({ error: 'The guest link changed. Open the current conversation and try again.' }, 409);
    }
    if (staff && request.method === 'POST' && ['issue', 'update'].includes(action)) {
        const statement = await request.json().catch(() => null);
        if (!statement || String(statement.room) !== room || !Array.isArray(statement.payments)) {
            return json({ error: 'Invalid statement' }, 400);
        }
        if (action === 'update' && (!active || portal.statement.guest !== statement.guest)) {
            return json({ error: 'Issue a new link for this guest.' }, 409);
        }
        const token = action === 'issue' ? crypto.randomUUID() : portal.token;
        const expires = action === 'issue' ? Date.now() + lifetime * 1000 : portal.expires;
        const { envelope, ...guestStatement } = statement;
        await kv.put(key, JSON.stringify({ token, expires, statement: guestStatement }), {
            expiration: Math.ceil(expires / 1000)
        });
        return json({ token, expires });
    }

    if (!active) return json({ error: 'No active guest link for this suite.' }, 404);
    const prefix = `portal-msg:${portal.token}:`;
    if (request.method === 'POST') {
        const payload = await request.json().catch(() => null);
        const body = typeof payload?.body === 'string' ? payload.body.trim() : '';
        if (!body || body.length > 2000) return json({ error: 'Enter a message up to 2,000 characters.' }, 400);
        const at = Date.now();
        const id = crypto.randomUUID();
        const message = { id, at, body, staff };
        await kv.put(`${prefix}${at}:${id}`, JSON.stringify(message), {
            expiration: Math.max(Math.ceil(portal.expires / 1000), Math.ceil(at / 1000) + 60)
        });
        return json({ message });
    }

    if (request.method !== 'GET') return json({ error: 'Method not allowed' }, 405);
    const messages = [];
    let cursor;
    do {
        const page = await kv.list({ prefix, cursor });
        const entries = await Promise.all(page.keys.map(({ name }) => kv.get(name, 'json')));
        messages.push(...entries.filter(Boolean));
        cursor = page.list_complete ? undefined : page.cursor;
    } while (cursor);
    return json({
        statement: portal.statement,
        expires: portal.expires,
        messages,
        ...(staff ? { token: portal.token } : {})
    });
}

