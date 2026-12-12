import React, { useEffect, useRef, useState } from 'react';
import { COPILOT_PERSONAS, useCopilot } from '../context/CopilotContext';
import { useProperty } from '../context/PropertyContext';
import { AppIcon } from './AppIcon';
import { CopilotMessageBubble } from './CopilotMessageBubble';

export const CopilotDrawer: React.FC = () => {
  const { activeRoute, navigate } = useProperty();
  const {
    activeRoleId,
    activePersona,
    activeModel,
    setActiveModel,
    switchRole,
    messages,
    isStreaming,
    sendPrompt,
    stopStreaming,
    clearActiveThread,
    drawerOpen,
    setDrawerOpen,
  } = useCopilot();

  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (drawerOpen) {
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isStreaming, drawerOpen]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [drawerOpen, setDrawerOpen]);

  // Hide floating launcher when already on the full Copilot view or inside the mobile Guest Portal
  if (activeRoute === 'copilot' || activeRoute === 'guest-portal') {
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput('');
    await sendPrompt(text);
  };

  const handleExpand = () => {
    setDrawerOpen(false);
    navigate('copilot');
  };

  return (
    <>
      {/* Floating Desk Copilot Launcher */}
      {!drawerOpen && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label="Open Desk Copilot chat"
          className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2.5 px-4 py-3 rounded-md bg-light-primary text-light-on-primary shadow-lg border border-light-primary hover:opacity-95 transition-opacity cursor-pointer print:hidden"
        >
          <AppIcon name="voice_chat" size={19} strokeWidth={2.1} duotone />
          <span className="font-label text-label-lg">Desk Copilot</span>
        </button>
      )}

      {/* Slide-Over Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end print:hidden">
          <div
            className="fixed inset-0 bg-black/25"
            onClick={() => setDrawerOpen(false)}
            aria-hidden="true"
          />

          <aside
            role="dialog"
            aria-modal="true"
            aria-label="OYO #90631 Desk Copilot"
            className="relative z-10 w-full max-w-md h-full bg-light-surface border-l border-light-outline-variant shadow-2xl flex flex-col"
          >
            {/* Header */}
            <div className="px-4 py-3.5 bg-light-surface-container-low border-b border-light-outline-variant flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                  <AppIcon name="voice_chat" size={17} strokeWidth={2.1} duotone />
                </div>
                <div className="min-w-0">
                  <p className="font-headline text-title-sm text-light-on-surface truncate">
                    Desk Copilot
                  </p>
                  <p className="font-mono text-[11px] text-light-on-surface-variant truncate">
                    {activePersona.title}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={clearActiveThread}
                  title="New thread"
                  aria-label="Start new chat thread"
                  className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
                >
                  <AppIcon name="add_comment" size={17} />
                </button>
                <button
                  type="button"
                  onClick={handleExpand}
                  title="Open full Desk Copilot view"
                  aria-label="Open full Desk Copilot view"
                  className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
                >
                  <AppIcon name="open_in_full" size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close Desk Copilot"
                  className="w-8 h-8 rounded inline-flex items-center justify-center text-light-on-surface-variant hover:bg-light-surface-container cursor-pointer"
                >
                  <AppIcon name="close" size={18} />
                </button>
              </div>
            </div>

            {/* Compact Role Switcher + Speed Mode */}
            <div className="px-4 py-2.5 border-b border-light-outline-variant bg-light-surface-container-lowest flex flex-col gap-2 shrink-0">
              <div className="grid grid-cols-2 gap-1.5">
                {COPILOT_PERSONAS.map(persona => {
                  const active = persona.id === activeRoleId;
                  return (
                    <button
                      key={persona.id}
                      type="button"
                      onClick={() => switchRole(persona.id)}
                      className={`px-2.5 py-1.5 rounded border text-left flex items-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant hover:text-light-on-surface'
                      }`}
                    >
                      <AppIcon name={persona.icon} size={15} duotone={active} />
                      <span className="font-label text-label-sm truncate">{persona.shortTitle}</span>
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="font-body text-[12px] text-light-on-surface-variant truncate">
                  Synced with live OYO #90631 data
                </span>
                <div className="inline-flex items-center rounded border border-light-outline-variant bg-light-surface-container p-0.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveModel('gemini-4-hydrogen')}
                    className={`px-2 py-0.5 rounded-sm font-label text-[11px] cursor-pointer ${
                      activeModel === 'gemini-4-hydrogen'
                        ? 'bg-light-surface-container-lowest text-light-primary'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    Standard
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModel('gemini-3.1-flash-lite')}
                    className={`px-2 py-0.5 rounded-sm font-label text-[11px] cursor-pointer ${
                      activeModel === 'gemini-3.1-flash-lite'
                        ? 'bg-light-surface-container-lowest text-light-primary'
                        : 'text-light-on-surface-variant'
                    }`}
                  >
                    Fast
                  </button>
                </div>
              </div>
            </div>

            {/* Scrollable Messages */}
            <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-3.5">
              {messages.map((msg, idx) => (
                <CopilotMessageBubble
                  key={msg.id}
                  message={msg}
                  personaTitle={activePersona.shortTitle}
                  isStreamingThis={isStreaming && idx === messages.length - 1 && msg.role === 'model'}
                />
              ))}
              <div ref={endRef} />
            </div>

            {/* Quick Prompt + Input */}
            <div className="p-3.5 border-t border-light-outline-variant bg-light-surface-container-low space-y-2.5 shrink-0">
              {messages.length <= 1 && (
                <div className="flex flex-col gap-1.5">
                  {activePersona.quickPrompts.slice(0, 2).map((prompt, i) => (
                    <button
                      key={i}
                      type="button"
                      disabled={isStreaming}
                      onClick={() => void sendPrompt(prompt)}
                      className="text-left px-2.5 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary text-light-on-surface-variant hover:text-light-primary font-body text-[12px] transition-colors cursor-pointer"
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}

              <form onSubmit={handleSubmit} className="flex items-center gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  aria-label={`Ask ${activePersona.shortTitle}`}
                  placeholder={`Ask ${activePersona.shortTitle}...`}
                  className="flex-1 min-w-0 h-10 px-3 rounded border border-light-outline-variant bg-light-surface-container-lowest font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/25 focus:outline-none"
                />
                {isStreaming ? (
                  <button
                    type="button"
                    onClick={stopStreaming}
                    aria-label="Stop response"
                    className="h-10 px-3 rounded bg-light-error text-white inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <AppIcon name="stop" size={16} />
                  </button>
                ) : (
                  <button
                    type="submit"
                    disabled={!input.trim()}
                    aria-label="Send message"
                    className="h-10 px-3.5 rounded bg-light-primary text-light-on-primary disabled:opacity-45 inline-flex items-center justify-center cursor-pointer shrink-0"
                  >
                    <AppIcon name="send" size={17} />
                  </button>
                )}
              </form>
            </div>
          </aside>
        </div>
      )}
    </>
  );
};
