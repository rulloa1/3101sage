import React, { useEffect, useState } from 'react';
import BrandMark from './BrandMark';
import TenantBalance from './TenantBalance';
import { WHATSAPP_API_BASE, isWhatsAppConfigured } from '../constants/integrations';
import { getStaffKey } from '../services/whatsappService';
import { sendGuestRequest } from '../services/syncService';
import { rememberGuestPortal } from '../services/guestPortalService';


async function portalRequest(room, token, staff, payload, action = '') {
    const path = staff ? 'staff/guest-portal' : 'guest-portal';
    const query = new URLSearchParams({ action });
    if (staff && token) query.set('thread', token);
    const response = await fetch(`${WHATSAPP_API_BASE}/${path}/${room}?${query}`, {
        method: payload ? 'POST' : 'GET',
        headers: {
            Authorization: `Bearer ${staff ? getStaffKey() : token}`,
            'Content-Type': 'application/json'
        },
        body: payload ? JSON.stringify(payload) : undefined
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Guest portal unavailable.');
    return data;
}

function Chat({ messages, onSend }) {
    const [body, setBody] = useState('');
    const [error, setError] = useState('');
    const [sending, setSending] = useState(false);

    async function submit(event) {
        event.preventDefault();
        setSending(true);
        setError('');
        try {
            await onSend(body);
            setBody('');
        } catch (failure) {
            setError(failure.message);
        } finally {
            setSending(false);
        }
    }

    return (
        <section className="space-y-3 rounded-xl border border-fg/15 bg-shell-850 p-4 text-fg">
            <h2 className="font-display text-lg">Front office chat</h2>
            <ol aria-label="Conversation" className="max-h-64 space-y-2 overflow-auto">
                {messages.map(message => (
                    <li key={message.id} className="rounded-lg bg-fg/[0.06] px-3 py-2">
                        <p className="text-xs text-fg-muted">{message.staff ? 'Front office' : 'Guest'} · {new Date(message.at).toLocaleString()}</p>
                        <p className="whitespace-pre-wrap break-words text-sm">{message.body}</p>
                    </li>
                ))}
            </ol>
            {messages.length === 0 && <p className="text-sm text-fg-muted">No messages yet.</p>}
            <form onSubmit={submit} className="space-y-2">
                <label className="block text-sm" htmlFor="portal-message">Message</label>
                <textarea id="portal-message" value={body} onChange={event => setBody(event.target.value)}
                    disabled={sending} maxLength={2000} rows={2} className="w-full rounded-lg bg-shell-950 p-2 text-sm" />
                <button disabled={sending || !body.trim()} className="rounded-lg bg-brand-600 px-4 py-2 text-sm text-white disabled:opacity-50">
                    {sending ? 'Sending…' : 'Send message'}
                </button>
                {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            </form>
        </section>
    );
}

function usePortal(room, token, staff) {
    const [data, setData] = useState(null);
    const [error, setError] = useState('');
    const [revision, setRevision] = useState(0);
    const refresh = () => setRevision(value => value + 1);

    useEffect(() => {
        if (!isWhatsAppConfigured() || (staff && !getStaffKey())) return;
        let current = true;
        let timer;
        async function poll() {
            try {
                const result = await portalRequest(room, token, staff);
                if (current) {
                    setData(result);
                    setError('');
                }
            } catch (failure) {
                if (current) {
                    setData(null);
                    setError(failure.message);
                }
            } finally {
                if (current) timer = setTimeout(poll, 5000);
            }
        }
        poll();
        return () => {
            current = false;
            clearTimeout(timer);
        };
    }, [room, token, staff, revision]);
    return { data, error, refresh };
}

export function GuestSignIn({ initialRoom = '' }) {
    const [room, setRoom] = useState(initialRoom);
    const [code, setCode] = useState('');
    const [session, setSession] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    async function signIn(event) {
        event.preventDefault();
        if (!isWhatsAppConfigured()) {
            setError('Guest dashboard unavailable. Please contact the front desk.');
            return;
        }
        const token = code.trim().toLowerCase();
        setBusy(true);
        setError('');
        try {
            await portalRequest(room, token, false);
            setSession({ room, token });
            setCode('');
        } catch (failure) {
            setError(failure.message);
        } finally {
            setBusy(false);
        }
    }

    if (session) return <GuestPortal {...session} onSignOut={() => setSession(null)} />;

    return (
        <main className="min-h-screen bg-shell-950 px-4 py-12 text-fg">
            <form onSubmit={signIn} className="mx-auto max-w-sm space-y-5 rounded-xl border border-fg/15 bg-shell-850 p-6">
                <BrandMark className="h-7 w-auto" />
                <h1 className="font-display text-3xl">Guest dashboard</h1>
                <p className="text-sm text-fg-muted">Check your balance and payments, or send a request to the front desk. Ask the desk for your guest access code.</p>
                <label className="block text-sm">Suite number
                    <input required inputMode="numeric" pattern="[0-9]{1,5}" maxLength={5} value={room} onChange={event => setRoom(event.target.value)}
                        className="mt-1 w-full rounded bg-shell-950 p-3" />
                </label>
                <label className="block text-sm">Guest access code
                    <input required type="password" autoComplete="current-password" value={code} onChange={event => setCode(event.target.value)}
                        className="mt-1 w-full rounded bg-shell-950 p-3" />
                </label>
                <button disabled={busy} className="w-full rounded bg-brand-600 p-3 text-white disabled:opacity-50">{busy ? 'Signing in…' : 'Sign in'}</button>
                {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
                <a href="tel:+18328340203" className="block text-sm underline">Call the front desk at (832) 834-0203</a>
            </form>
        </main>
    );
}

function QuickRequests({ roomId, send }) {
    const [busy, setBusy] = useState(false);
    const [status, setStatus] = useState('');
    async function request(body, requestType, label) {
        setBusy(true);
        setStatus('');
        try {
            // The chat keeps the conversation; the structured request is what
            // raises "Guest requests waiting" on the desk board and tags the room.
            await send(body);
            if (Number.isFinite(roomId)) {
                await sendGuestRequest({
                    id: `GR_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
                    roomId,
                    requestType,
                    label,
                    note: '',
                    requestTimestamp: Date.now()
                });
            }
            setStatus('Request sent to the front desk.');
        } catch (failure) {
            setStatus(failure.message);
        } finally {
            setBusy(false);
        }
    }
    return <section className="space-y-3 rounded-xl border border-fg/15 bg-shell-850 p-4 text-fg">
        <h2 className="font-display text-lg">Room requests</h2>
        <div className="flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => request('Please bring fresh towels.', 'towels', 'Fresh towels')} className="rounded bg-fg/10 px-4 py-3 text-sm">Request towels</button>
            <button disabled={busy} onClick={() => request('Please mark my room Do Not Disturb.', 'dnd', 'Do Not Disturb')} className="rounded bg-fg/10 px-4 py-3 text-sm">Request Do Not Disturb</button>
        </div>
        {status && <p role="status" className="text-sm">{status}</p>}
    </section>;
}

export function GuestPortal({ room, token, onSignOut }) {
    const { data, error, refresh } = usePortal(room, token, false);
    const signOut = onSignOut && <button onClick={onSignOut} className="text-sm underline">Sign out</button>;

    if (!data) return (
        <main className="min-h-screen space-y-4 bg-shell-950 p-6 text-fg">
            {error || (isWhatsAppConfigured() ? 'Loading your guest dashboard…' : 'Guest dashboard unavailable. Contact the front office.')}
            <div>{signOut}</div>
        </main>
    );

    // After a room move the saved link still carries the old suite number; the
    // Worker answers with the suite the guest is in now.
    const activeRoom = Number(data.room) || Number(room);

    async function send(body) {
        await portalRequest(activeRoom, token, false, { body });
        refresh();
    }

    return <TenantBalance statement={data.statement} portal>
        <QuickRequests roomId={activeRoom} send={send} />
        <Chat messages={data.messages} onSend={send} />
        {signOut}
    </TenantBalance>;
}

export function StaffGuestPortal({ statement }) {
    const room = statement.room;
    const { data, error, refresh } = usePortal(room, '', true);

    // Remember this suite so the desk's Messages inbox and board keep watching
    // its guest chat without anyone opening the statement again.
    useEffect(() => {
        if (data?.token) rememberGuestPortal(room);
    }, [data?.token, room]);
    const [status, setStatus] = useState('');
    const [busy, setBusy] = useState(false);

    if (!isWhatsAppConfigured() || !getStaffKey()) return (
        <p className="text-sm text-fg-muted">Guest dashboard requires the Worker connection and the staff key from Messages.</p>
    );

    async function publish(action) {
        setBusy(true);
        setStatus('');
        try {
            await portalRequest(room, data?.token, true, statement, action);
            setStatus(action === 'issue' ? 'Guest link created.' : 'Guest balance and payment history updated.');
            refresh();
        } catch (failure) {
            setStatus(failure.message);
        } finally {
            setBusy(false);
        }
    }

    const link = data && `${location.href.split('#')[0]}#guest=${room}.${data.token}`;
    return (
        <section className="space-y-3 border-t border-fg/15 pt-4 text-fg">
            <h3 className="font-display text-lg">Guest dashboard</h3>
            <p className="text-sm text-fg-muted">Share the link privately. It expires after seven days. Creating a new link replaces the current link and starts a new conversation.</p>
            <div className="flex flex-wrap gap-2">
                <button disabled={busy} onClick={() => publish('issue')} className="rounded bg-brand-600 px-3 py-2 text-sm text-white">Create new guest link</button>
                {data && <button disabled={busy} onClick={() => publish('update')} className="rounded bg-fg/10 px-3 py-2 text-sm">Publish current balance</button>}
            </div>
            {(status || error) && <p role="status" className="text-sm text-fg-muted">{status || error}</p>}
            {link && <>
                <label className="block text-sm">Guest access code for the room sign
                    <input readOnly value={data.token} onFocus={event => event.target.select()}
                        className="mt-1 w-full rounded bg-shell-950 p-2 text-xs" />
                </label>
                <label className="block text-sm">Guest dashboard link
                    <input readOnly value={link} onFocus={event => event.target.select()}
                        className="mt-1 w-full rounded bg-shell-950 p-2 text-xs" />
                </label>
                <Chat key={data.token} messages={data.messages} onSend={async body => {
                    await portalRequest(room, data.token, true, { body });
                    refresh();
                }} />
            </>}
        </section>
    );
}
