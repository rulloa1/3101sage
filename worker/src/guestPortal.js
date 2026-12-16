const lifetime = 7 * 24 * 60 * 60;
const portalKey = (room) => `portal:${room}`;
const tokenKey = (token) => `portal-token:${token}`;

// KV mocks in tests may not implement delete; the real KV does.
async function dropKey(kv, key) {
    if (typeof kv.delete === 'function') await kv.delete(key);
}

export async function guestPortal(request, env, room, staff, json) {
    if (!/^\d{1,5}$/.test(room)) return json({ error: 'Invalid suite' }, 400);
    const kv = env.WHATSAPP_KV;
    if (!kv) return json({ error: 'Guest portal unavailable' }, 503);
    const credential = request.headers.get('Authorization');
    let resolvedRoom = room;
    let portal = await kv.get(portalKey(room), 'json');
    let active = portal && portal.expires > Date.now();

    // A guest keeps the same link and access code after a room move. The token
    // index records which suite the guest is in now, so a saved link that still
    // carries the old suite number opens that guest's own dashboard.
    if (!staff && (!active || credential !== `Bearer ${portal.token}`)) {
        const offered = String(credential || '').replace(/^Bearer\s+/i, '').trim();
        const index = /^[A-Za-z0-9-]{8,64}$/.test(offered) ? await kv.get(tokenKey(offered), 'json') : null;
        // Only the suites this guest actually moved out of still answer to the
        // code. Any other suite number is rejected, as before.
        const fromOldSuite = index && String(index.room) !== room && Array.isArray(index.prev) && index.prev.includes(room);
        const moved = fromOldSuite ? await kv.get(portalKey(index.room), 'json') : null;
        if (!moved || moved.expires <= Date.now() || moved.token !== offered) {
            return json({ error: 'This guest link has expired or is invalid.' }, 401);
        }
        resolvedRoom = String(index.room);
        portal = moved;
        active = true;
    }

    const query = new URL(request.url).searchParams;
    const action = query.get('action');

    // Move this suite's guest dashboard (link, statement and chat) to another
    // suite. The token stays the same and messages are stored by token, so the
    // conversation follows the guest without copying anything.
    if (staff && request.method === 'POST' && action === 'move') {
        const payload = await request.json().catch(() => null);
        const toRoom = String(payload?.toRoom ?? '');
        if (!/^\d{1,5}$/.test(toRoom) || toRoom === room) {
            return json({ error: 'Choose another suite.' }, 400);
        }
        if (!active) return json({ moved: false });
        const previous = await kv.get(portalKey(toRoom), 'json');
        const index = await kv.get(tokenKey(portal.token), 'json');
        const prev = [...new Set([...(Array.isArray(index?.prev) ? index.prev : []), room])]
            .filter((suite) => suite !== toRoom);
        const movedPortal = {
            token: portal.token,
            expires: portal.expires,
            statement: { ...portal.statement, room: Number(toRoom) }
        };
        await kv.put(portalKey(toRoom), JSON.stringify(movedPortal), {
            expiration: Math.ceil(portal.expires / 1000)
        });
        await kv.put(tokenKey(portal.token), JSON.stringify({ room: toRoom, prev }), {
            expiration: Math.ceil(portal.expires / 1000)
        });
        await dropKey(kv, portalKey(room));
        // A WhatsApp thread linked to the old suite belongs to the same guest,
        // so it moves with them and stays in the suite's one Messages thread.
        const convIndex = await kv.get('conv:index', 'json').catch(() => null);
        if (Array.isArray(convIndex)) {
            let relinked = false;
            convIndex.forEach((conv) => {
                if (conv && Number(conv.roomId) === Number(room)) {
                    conv.roomId = Number(toRoom);
                    relinked = true;
                }
            });
            if (relinked) await kv.put('conv:index', JSON.stringify(convIndex));
        }
        // A previous guest's link for the target suite stops working now that
        // this guest is in the suite.
        if (previous?.token && previous.token !== portal.token) {
            await dropKey(kv, tokenKey(previous.token));
        }
        return json({ moved: true, room: Number(toRoom), token: portal.token, expires: portal.expires });
    }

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
        const key = portalKey(room);
        const token = action === 'issue' ? crypto.randomUUID() : portal.token;
        const expires = action === 'issue' ? Date.now() + lifetime * 1000 : portal.expires;
        const { envelope, ...guestStatement } = statement;
        await kv.put(key, JSON.stringify({ token, expires, statement: guestStatement }), {
            expiration: Math.ceil(expires / 1000)
        });
        await kv.put(tokenKey(token), JSON.stringify({ room, prev: [] }), {
            expiration: Math.ceil(expires / 1000)
        });
        if (portal?.token && portal.token !== token) await dropKey(kv, tokenKey(portal.token));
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
        room: Number(resolvedRoom),
        statement: portal.statement,
        expires: portal.expires,
        messages,
        ...(staff ? { token: portal.token } : {})
    });
}
