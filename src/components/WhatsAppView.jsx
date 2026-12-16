import React, { useEffect, useMemo, useState } from 'react';
import { buildDeskThreads, mergeThreadMessages, lastIncomingChannel } from '../services/guestThreads';
import { guestPortalSeen } from '../services/guestPortalService';

function timeLabel(ts) {
    if (!ts) return '';
    const date = new Date(ts);
    const sameDay = date.toDateString() === new Date().toDateString();
    return sameDay
        ? date.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
        : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function channelLabel(channel, dict) {
    return channel === 'dashboard' ? dict.waGuestDashboard : dict.waWhatsAppChannel;
}

function ThreadRow({ thread, dict, active, onSelect }) {
    const conv = thread.conv;
    const roomId = thread.room ?? thread.roomId ?? null;
    const title = conv?.guestName || (roomId != null ? `${dict.suiteLabel} ${roomId}` : conv?.phone || '');
    const both = Boolean(thread.portal && conv);
    const via = both
        ? `${dict.suiteLabel} ${thread.room} · ${dict.waChannelsBoth}`
        : thread.portal
            ? `${dict.suiteLabel} ${thread.room} · ${dict.waGuestDashboard}`
            : (roomId != null ? `${dict.waLinkedRoom}: ${dict.suiteLabel} ${roomId}` : dict.waUnlinked);
    return (
        <button
            type="button"
            onClick={onSelect}
            className={`flex w-full items-start gap-2.5 rounded-lg px-3 py-2.5 text-left transition ${
                active ? 'bg-brand-600/15 border border-brand-500/30' : 'border border-transparent hover:bg-fg/[0.04]'
            }`}
        >
            <div className={`flex h-9 w-9 flex-shrink-0 items-center justify-center gap-1 rounded-full ${
                both ? 'bg-fg/[0.06]' : thread.portal ? 'bg-amber-500/15' : 'bg-emerald-500/15'
            }`}>
                {thread.portal && <i className="fa-solid fa-comment-dots text-[11px] text-amber-300" aria-hidden="true"></i>}
                {conv && <i className="fa-brands fa-whatsapp text-[13px] text-emerald-300" aria-hidden="true"></i>}
            </div>
            <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[12px] font-bold text-fg">{title}</span>
                    <span className="flex-shrink-0 text-[10px] font-medium text-fg-subtle">{timeLabel(thread.lastAt)}</span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-fg-muted">
                    {thread.lastOut ? `${dict.waYou}: ` : ''}{thread.lastBody || dict.waNoMessagesYet}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-fg-subtle">
                    {conv?.phone && thread.portal ? `${via} · ${conv.phone}` : via}
                </p>
            </div>
            <div className="mt-1 flex flex-shrink-0 flex-col items-end gap-1">
                {thread.unread && <span className="h-2 w-2 rounded-full bg-brand-500" aria-hidden="true"></span>}
                {thread.botHandedOff && (
                    <i className="fa-solid fa-user-headset text-[10px] text-amber-400" role="img" aria-label={dict.waBotHandedOff} title={dict.waBotHandedOff}></i>
                )}
            </div>
        </button>
    );
}

function MessageBubble({ message, dict }) {
    const isOut = message.direction === 'out';
    return (
        <div className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-xl px-3 py-2 text-[12.5px] leading-relaxed ${
                isOut ? 'bg-brand-600 text-white' : 'bg-shell-900 text-fg-2 border border-fg/[0.06]'
            }`}>
                <p className="whitespace-pre-wrap break-words">{message.body}</p>
                <p className={`mt-1 text-[9.5px] ${isOut ? 'text-white/70' : 'text-fg-subtle'}`}>{timeLabel(message.timestamp)}</p>
            </div>
        </div>
    );
}

// A bubble in a suite thread: same look as WhatsApp, with the channel marked.
function SuiteMessageBubble({ message, dict }) {
    const isOut = message.side === 'out';
    return (
        <div className={`flex ${isOut ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] rounded-xl px-3 py-2 text-[12.5px] leading-relaxed ${
                isOut ? 'bg-brand-600 text-white' : 'bg-shell-900 text-fg-2 border border-fg/[0.06]'
            }`}>
                <p className="whitespace-pre-wrap break-words">{message.body}</p>
                <p className={`mt-1 text-[9.5px] ${isOut ? 'text-white/70' : 'text-fg-subtle'}`}>
                    {channelLabel(message.channel, dict)} &middot; {timeLabel(message.at)}
                </p>
            </div>
        </div>
    );
}

function StaffKeyForm({ dict, rejected, onSave }) {
    const [value, setValue] = useState('');
    return (
        <section className="flex h-[60vh] flex-col items-center justify-center rounded-xl border border-dashed border-fg/15 bg-shell-850 px-6 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-300">
                <i className="fa-solid fa-key text-lg"></i>
            </div>
            <h2 className="mt-3 font-display text-[20px] text-fg">{dict.waKeyTitle}</h2>
            <p className="mt-1.5 max-w-sm text-[11.5px] leading-relaxed text-fg-muted">{dict.waKeyDesc}</p>
            {rejected && (
                <p className="mt-2 rounded-md border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-rose-200">{dict.waKeyRejected}</p>
            )}
            <form
                className="mt-4 flex w-full max-w-sm items-center gap-2"
                onSubmit={(e) => {
                    e.preventDefault();
                    if (value.trim()) onSave(value.trim());
                }}
            >
                <input
                    type="password"
                    autoComplete="current-password"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder={dict.waKeyPlaceholder}
                    aria-label={dict.waKeyPlaceholder}
                    className="flex-1 rounded-lg border border-fg/[0.08] bg-shell-900 px-3 py-2 text-[12px] font-medium text-fg-2 placeholder:text-fg-subtle outline-none focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/20"
                />
                <button
                    type="submit"
                    disabled={!value.trim()}
                    className="cursor-pointer rounded-lg bg-emerald-600 px-3.5 py-2 text-[11.5px] font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                    {dict.waKeySave}
                </button>
            </form>
        </section>
    );
}

export default function WhatsAppView({
    dict,
    rooms,
    configured,
    needsKey,
    keyRejected,
    onSaveKey,
    onForgetKey,
    conversations,
    guestChats = {},
    activeGuestChatRoom = null,
    onSelectGuestChat,
    onReplyGuestChat,
    activePhone,
    thread,
    loading,
    error,
    onSelectConversation,
    onSend,
    onLinkRoom,
    onToggleBot,
    onRetry
}) {
    const [draft, setDraft] = useState('');
    const [sending, setSending] = useState(false);
    const [linking, setLinking] = useState(false);
    const [togglingBot, setTogglingBot] = useState(false);
    const [guestDraft, setGuestDraft] = useState('');
    const [guestSending, setGuestSending] = useState(false);
    const [replyChannel, setReplyChannel] = useState('dashboard');

    const activeConversation = useMemo(
        () => conversations.find((c) => c.phone === activePhone) || null,
        [conversations, activePhone]
    );

    // One inbox row per suite: the guest dashboard chat and the WhatsApp thread
    // linked to that same suite are the same conversation.
    const threads = useMemo(
        () => buildDeskThreads({ guestChats, conversations, seenAt: guestPortalSeen }),
        [guestChats, conversations]
    );

    const activePortal = activeGuestChatRoom != null ? guestChats[activeGuestChatRoom] || null : null;
    const activeSuiteConv = activePortal
        ? conversations.find((c) => c.phone === activePhone && Number(c.roomId) === activePortal.room) || null
        : null;

    const suiteMessages = useMemo(
        () => (activePortal
            ? mergeThreadMessages(activePortal.messages, activeSuiteConv && thread ? thread : [])
            : []),
        [activePortal, activeSuiteConv, thread]
    );

    useEffect(() => {
        setDraft('');
        setGuestDraft('');
    }, [activePhone, activeGuestChatRoom]);

    // Reply on the channel the guest wrote on last, until the desk picks one.
    useEffect(() => {
        setReplyChannel(lastIncomingChannel(suiteMessages) || (activeSuiteConv ? 'whatsapp' : 'dashboard'));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [activeGuestChatRoom, activeSuiteConv?.phone]);

    if (!configured) {
        return (
            <section className="flex h-[60vh] flex-col items-center justify-center rounded-xl border border-dashed border-fg/15 bg-shell-850 px-6 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-500/10 text-emerald-300">
                    <i className="fa-brands fa-whatsapp text-xl"></i>
                </div>
                <h2 className="mt-3 font-display text-[20px] text-fg">{dict.waUnconfiguredTitle}</h2>
                <p className="mt-1.5 max-w-sm text-[11.5px] leading-relaxed text-fg-muted">{dict.waUnconfiguredDesc}</p>
            </section>
        );
    }

    if (needsKey) {
        return <StaffKeyForm dict={dict} rejected={keyRejected} onSave={onSaveKey} />;
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!draft.trim() || !activePhone || sending) return;
        setSending(true);
        try {
            await onSend(activePhone, draft.trim());
            setDraft('');
        } finally {
            setSending(false);
        }
    };

    const handleSuiteReply = async (e) => {
        e.preventDefault();
        const body = guestDraft.trim();
        if (!body || !activePortal || guestSending) return;
        setGuestSending(true);
        try {
            if (activeSuiteConv && replyChannel === 'whatsapp') {
                await onSend(activeSuiteConv.phone, body);
                setGuestDraft('');
            } else {
                const ok = await onReplyGuestChat?.(activePortal.room, body);
                if (ok) setGuestDraft('');
            }
        } finally {
            setGuestSending(false);
        }
    };

    return (
        <section className="grid h-[70vh] grid-cols-1 gap-3.5 rounded-xl border border-fg/[0.07] bg-shell-850 p-3 sm:grid-cols-[280px_1fr]">
            {/* Conversation list */}
            <div className="flex min-h-0 flex-col border-b border-fg/[0.07] pb-3 sm:border-b-0 sm:border-r sm:pb-0 sm:pr-3">
                <div className="mb-2 flex items-start justify-between gap-2 px-1">
                    <div>
                        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-fg-subtle">{dict.waTitle}</p>
                        <h2 className="font-display text-[18px] leading-tight text-fg">{dict.messagesTab}</h2>
                    </div>
                    <button
                        type="button"
                        onClick={onForgetKey}
                        title={dict.waKeyForgetHint}
                        className="mt-0.5 cursor-pointer rounded-md px-2 py-1 text-[10px] font-semibold text-fg-subtle hover:bg-fg/[0.04] hover:text-fg-3"
                    >
                        <i className="fa-solid fa-lock mr-1"></i>{dict.waKeyForget}
                    </button>
                </div>

                {error && (
                    <div className="mx-1 mb-2 flex items-center justify-between gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-2 text-[10.5px] font-semibold text-rose-200">
                        <span className="truncate">{dict.waLoadFailed}</span>
                        <button type="button" onClick={onRetry} className="flex-shrink-0 cursor-pointer rounded-md bg-rose-500/20 px-2 py-1 text-rose-100 hover:bg-rose-500/30">
                            {dict.waRetry}
                        </button>
                    </div>
                )}

                <p className="px-1 pb-1 text-[10px] leading-snug text-fg-subtle">{dict.waInboxHint}</p>

                <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
                    {threads.length === 0 && !loading ? (
                        <div className="px-2 py-6 text-center">
                            <p className="text-[12px] font-bold text-fg">{dict.waNoConversations}</p>
                            <p className="mt-1 text-[11px] text-fg-subtle">{dict.waNoConversationsDesc}</p>
                        </div>
                    ) : (
                        threads.map((item) => (
                            <ThreadRow
                                key={item.key}
                                thread={item}
                                dict={dict}
                                active={item.portal
                                    ? activeGuestChatRoom === item.room
                                    : activeGuestChatRoom == null && activePhone === item.conv.phone}
                                onSelect={() => {
                                    if (item.portal) {
                                        onSelectGuestChat?.(item.room);
                                        if (item.conv) onSelectConversation?.(item.conv.phone);
                                    } else {
                                        onSelectGuestChat?.(null);
                                        onSelectConversation?.(item.conv.phone);
                                    }
                                }}
                            />
                        ))
                    )}
                </div>
            </div>

            {/* Thread */}
            <div className="flex min-h-0 flex-col">
                {activePortal ? (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-fg/[0.07] pb-2.5">
                            <div className="min-w-0">
                                <p className="truncate text-[13px] font-bold text-fg">
                                    {dict.suiteLabel} {activePortal.room}
                                    {activeSuiteConv?.guestName ? ` · ${activeSuiteConv.guestName}` : ''}
                                </p>
                                <p className="truncate text-[10.5px] text-fg-subtle">
                                    {activeSuiteConv ? dict.waThreadBothHint : dict.waThreadDashboardHint}
                                </p>
                            </div>

                            {activeSuiteConv && (
                                <div className="flex flex-shrink-0 flex-wrap items-center gap-1.5">
                                    <button
                                        type="button"
                                        disabled={togglingBot}
                                        onClick={async () => {
                                            setTogglingBot(true);
                                            try {
                                                await onToggleBot(activeSuiteConv.phone, activeSuiteConv.botActive === false);
                                            } finally {
                                                setTogglingBot(false);
                                            }
                                        }}
                                        className={`flex cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                            activeSuiteConv.botActive === false
                                                ? 'border-amber-400/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                                                : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                        }`}
                                        title={activeSuiteConv.botActive === false ? dict.waHandToBot : dict.waHandToStaff}
                                    >
                                        <i className={`fa-solid ${activeSuiteConv.botActive === false ? 'fa-user-headset' : 'fa-robot'} text-[10px]`}></i>
                                        {activeSuiteConv.botActive === false ? dict.waBotHandedOff : dict.waBotActive}
                                    </button>

                                    <select
                                        disabled={linking}
                                        value={activeSuiteConv.roomId ?? ''}
                                        onChange={async (e) => {
                                            const roomId = e.target.value ? Number(e.target.value) : null;
                                            setLinking(true);
                                            try {
                                                await onLinkRoom(activeSuiteConv.phone, roomId);
                                            } finally {
                                                setLinking(false);
                                            }
                                        }}
                                        className="rounded-lg border border-fg/[0.08] bg-shell-900 py-1.5 pl-2.5 pr-7 text-[11px] font-semibold text-fg-2 outline-none focus:ring-2 focus:ring-brand-500/30 [&_option]:bg-shell-850"
                                    >
                                        <option value="">{dict.waLinkToRoom}</option>
                                        {rooms.map((r) => (
                                            <option key={r.id} value={r.id}>{dict.suiteLabel} {r.id} &middot; {r.type}</option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>

                        <div className="my-2 min-h-0 flex-1 space-y-2 overflow-y-auto px-1">
                            {suiteMessages.length === 0 && (
                                <p className="py-6 text-center text-[11.5px] text-fg-subtle">{dict.waNoMessagesYet}</p>
                            )}
                            {suiteMessages.map((message) => (
                                <SuiteMessageBubble key={message.key} message={message} dict={dict} />
                            ))}
                        </div>

                        <form onSubmit={handleSuiteReply} className="flex flex-wrap items-center gap-2 border-t border-fg/[0.07] pt-2.5">
                            {activeSuiteConv && (
                                <div role="group" aria-label={dict.waReplyOn} className="flex flex-shrink-0 rounded-lg border border-fg/[0.08] p-0.5">
                                    {['dashboard', 'whatsapp'].map((channel) => (
                                        <button
                                            key={channel}
                                            type="button"
                                            onClick={() => setReplyChannel(channel)}
                                            aria-pressed={replyChannel === channel}
                                            className={`cursor-pointer rounded-md px-2 py-1 text-[10px] font-bold transition ${
                                                replyChannel === channel ? 'bg-brand-600 text-white' : 'text-fg-muted hover:text-fg'
                                            }`}
                                        >
                                            {channelLabel(channel, dict)}
                                        </button>
                                    ))}
                                </div>
                            )}
                            <input
                                type="text"
                                value={guestDraft}
                                onChange={(e) => setGuestDraft(e.target.value)}
                                placeholder={dict.waTypeMessage}
                                aria-label={dict.waTypeMessage}
                                className="min-w-[140px] flex-1 rounded-lg border border-fg/[0.08] bg-shell-900 px-3 py-2 text-[12px] font-medium text-fg-2 placeholder:text-fg-subtle outline-none focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/20"
                            />
                            <button
                                type="submit"
                                disabled={!guestDraft.trim() || guestSending}
                                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-[11.5px] font-bold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <i className="fa-solid fa-paper-plane text-[11px]"></i>
                                {guestSending ? dict.waSending : dict.waSend}
                            </button>
                        </form>
                    </>
                ) : !activePhone ? (
                    <div className="flex flex-1 items-center justify-center text-[12px] font-medium text-fg-subtle">
                        {dict.waSelectConversation}
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-fg/[0.07] pb-2.5">
                            <div className="min-w-0">
                                <p className="truncate text-[13px] font-bold text-fg">
                                    {activeConversation?.guestName || activeConversation?.phone}
                                </p>
                                <p className="truncate text-[10.5px] text-fg-subtle">
                                    {activeConversation?.roomId
                                        ? `${dict.waLinkedRoom}: ${dict.suiteLabel} ${activeConversation.roomId}`
                                        : dict.waUnlinked}
                                </p>
                            </div>

                            <button
                                type="button"
                                disabled={togglingBot}
                                onClick={async () => {
                                    setTogglingBot(true);
                                    try {
                                        await onToggleBot(activePhone, activeConversation?.botActive === false);
                                    } finally {
                                        setTogglingBot(false);
                                    }
                                }}
                                className={`flex flex-shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-bold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                                    activeConversation?.botActive === false
                                        ? 'border-amber-400/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                                        : 'border-emerald-400/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                }`}
                                title={activeConversation?.botActive === false ? dict.waHandToBot : dict.waHandToStaff}
                            >
                                <i className={`fa-solid ${activeConversation?.botActive === false ? 'fa-user-headset' : 'fa-robot'} text-[10px]`}></i>
                                {activeConversation?.botActive === false ? dict.waBotHandedOff : dict.waBotActive}
                            </button>

                            <select
                                disabled={linking}
                                value={activeConversation?.roomId ?? ''}
                                onChange={async (e) => {
                                    const roomId = e.target.value ? Number(e.target.value) : null;
                                    setLinking(true);
                                    try {
                                        await onLinkRoom(activePhone, roomId);
                                    } finally {
                                        setLinking(false);
                                    }
                                }}
                                className="rounded-lg border border-fg/[0.08] bg-shell-900 py-1.5 pl-2.5 pr-7 text-[11px] font-semibold text-fg-2 outline-none focus:ring-2 focus:ring-brand-500/30 [&_option]:bg-shell-850"
                            >
                                <option value="">{dict.waLinkToRoom}</option>
                                {rooms.map((r) => (
                                    <option key={r.id} value={r.id}>{dict.suiteLabel} {r.id} &middot; {r.type}</option>
                                ))}
                            </select>
                        </div>

                        <div className="my-2 min-h-0 flex-1 space-y-2 overflow-y-auto px-1">
                            {(thread || []).map((message) => (
                                <MessageBubble key={message.id} message={message} dict={dict} />
                            ))}
                        </div>

                        <form onSubmit={handleSubmit} className="flex items-center gap-2 border-t border-fg/[0.07] pt-2.5">
                            <input
                                type="text"
                                value={draft}
                                onChange={(e) => setDraft(e.target.value)}
                                placeholder={dict.waTypeMessage}
                                aria-label={dict.waTypeMessage}
                                className="flex-1 rounded-lg border border-fg/[0.08] bg-shell-900 px-3 py-2 text-[12px] font-medium text-fg-2 placeholder:text-fg-subtle outline-none focus:border-brand-500/50 focus:ring-2 focus:ring-brand-500/20"
                            />
                            <button
                                type="submit"
                                disabled={!draft.trim() || sending}
                                className="flex cursor-pointer items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-[11.5px] font-bold text-white transition hover:bg-emerald-500 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                            >
                                <i className="fa-solid fa-paper-plane text-[11px]"></i>
                                {sending ? dict.waSending : dict.waSend}
                            </button>
                        </form>
                    </>
                )}
            </div>
        </section>
    );
}
