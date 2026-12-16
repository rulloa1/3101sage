import React, { useEffect, useRef, useState } from 'react';
import { AppIcon, IconBadge } from '../components/AppIcon';
import { CopilotMessageBubble } from '../components/CopilotMessageBubble';
import { MobileNavButton } from '../components/MobileNavButton';
import { COPILOT_PERSONAS, useCopilot } from '../context/CopilotContext';
import { useProperty } from '../context/PropertyContext';
import { calcFolio } from '../lib/folioMath';

interface CopilotViewProps {
  onOpenMobileNav: () => void;
}

export const CopilotView: React.FC<CopilotViewProps> = ({ onOpenMobileNav }) => {
  const {
    activeRoleId,
    activePersona,
    activeModel,
    setActiveModel,
    switchRole,
    messages,
    allThreads,
    isStreaming,
    sendPrompt,
    stopStreaming,
    clearActiveThread,
  } = useCopilot();

  const { suites, hkTasks, reservations, folios, tickets, threads } = useProperty();
  const [input, setInput] = useState('');
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const cleanCount = suites.filter(s => s.status === 'clean').length;
  const dirtyCount = hkTasks.filter(t => t.status === 'dirty').length;
  const arrivalsCount = reservations.filter(r => r.group === 'arrivals').length;
  const activeHoldsCount = tickets.filter(t => !t.resolved).length;
  const unreadMessagesCount = threads.filter(t => t.unread).length;
  const openFoliosCount = folios.filter(f => calcFolio(f).balance > 0.01).length;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text || isStreaming) return;
    setInput('');
    await sendPrompt(text);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (input.trim() && !isStreaming) {
        const text = input.trim();
        setInput('');
        void sendPrompt(text);
      }
    }
  };

  const handleQuickPrompt = (prompt: string) => {
    if (isStreaming) return;
    void sendPrompt(prompt);
  };

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 h-screen flex flex-col overflow-hidden bg-light-surface focus:outline-none">
      {/* Top Header */}
      <header className="px-6 py-4 bg-light-surface-container-low border-b border-light-outline-variant flex flex-wrap items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3 min-w-0">
          <MobileNavButton onClick={onOpenMobileNav} />
          <div className="min-w-0">
            <h1 className="font-headline text-headline-lg text-light-on-surface truncate">
              Desk Copilot
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Role-specialized assistant grounded in live OYO #90631 Houston Galleria operations
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          {/* Speed Mode Selector */}
          <div
            role="group"
            aria-label="Response mode"
            className="inline-flex items-center p-0.5 rounded bg-light-surface-container border border-light-outline-variant"
          >
            <button
              type="button"
              aria-pressed={activeModel === 'gemini-4-hydrogen'}
              onClick={() => setActiveModel('gemini-4-hydrogen')}
              className={`px-3 py-1.5 rounded-sm font-label text-label-md transition-colors cursor-pointer ${
                activeModel === 'gemini-4-hydrogen'
                  ? 'bg-light-surface-container-lowest text-light-primary shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Standard
            </button>
            <button
              type="button"
              aria-pressed={activeModel === 'gemini-3.1-flash-lite'}
              onClick={() => setActiveModel('gemini-3.1-flash-lite')}
              className={`px-3 py-1.5 rounded-sm font-label text-label-md transition-colors cursor-pointer ${
                activeModel === 'gemini-3.1-flash-lite'
                  ? 'bg-light-surface-container-lowest text-light-primary shadow-xs'
                  : 'text-light-on-surface-variant hover:text-light-on-surface'
              }`}
            >
              Fast
            </button>
          </div>

          <button
            type="button"
            onClick={clearActiveThread}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded border border-light-outline-variant bg-light-surface-container-lowest text-light-on-surface hover:bg-light-surface-container font-label text-label-lg transition-colors cursor-pointer"
          >
            <AppIcon name="add_comment" size={16} />
            <span>New Thread</span>
          </button>
        </div>
      </header>

      {/* Main 2-column Workspace */}
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* Left Role & Live Context Column */}
        <aside className="lg:w-76 shrink-0 border-b lg:border-b-0 lg:border-r border-light-outline-variant bg-light-surface-container-low/60 overflow-y-auto p-4 flex flex-col gap-5">
          <div>
            <p className="font-label text-label-sm uppercase text-light-outline px-1 mb-2">
              Assistant Role
            </p>
            <div className="grid grid-cols-2 lg:grid-cols-1 gap-2">
              {COPILOT_PERSONAS.map(persona => {
                const isSelected = persona.id === activeRoleId;
                const turnCount = (allThreads[persona.id] ?? []).filter(
                  m => m.role === 'user'
                ).length;
                return (
                  <button
                    key={persona.id}
                    type="button"
                    onClick={() => switchRole(persona.id)}
                    className={`w-full text-left p-3 rounded border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-light-surface-container-lowest border-light-primary shadow-xs'
                        : 'bg-light-surface-container-lowest/60 border-light-outline-variant hover:bg-light-surface-container-lowest'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2.5 min-w-0">
                        <IconBadge
                          name={persona.icon}
                          tone={isSelected ? 'crimson' : 'neutral'}
                          size="sm"
                        />
                        <span
                          className={`font-label text-label-lg truncate ${
                            isSelected ? 'text-light-primary' : 'text-light-on-surface'
                          }`}
                        >
                          {persona.title}
                        </span>
                      </span>
                      {turnCount > 0 && (
                        <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant tabular-nums shrink-0">
                          {turnCount}
                        </span>
                      )}
                    </div>
                    <p className="hidden lg:block mt-1 font-body text-body-sm text-light-on-surface-variant leading-snug">
                      {persona.subtitle}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Live Synced Property Context Summary */}
          <div className="hidden lg:block rounded border border-light-outline-variant bg-light-surface-container-lowest p-3.5">
            <div className="flex items-center justify-between gap-2 mb-2.5">
              <p className="font-label text-label-sm uppercase text-light-outline">
                Live Property Feed
              </p>
              <span className="font-mono text-[11px] text-light-primary">Synced</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-left">
              <div className="p-2 rounded bg-light-surface-container-low">
                <p className="font-mono text-title-sm text-light-primary tabular-nums">{cleanCount}</p>
                <p className="font-body text-[11px] text-light-on-surface-variant">Clean Suites</p>
              </div>
              <div className="p-2 rounded bg-light-surface-container-low">
                <p className="font-mono text-title-sm text-status-dirty tabular-nums">{dirtyCount}</p>
                <p className="font-body text-[11px] text-light-on-surface-variant">Dirty Queue</p>
              </div>
              <div className="p-2 rounded bg-light-surface-container-low">
                <p className="font-mono text-title-sm text-light-on-surface tabular-nums">{arrivalsCount}</p>
                <p className="font-body text-[11px] text-light-on-surface-variant">Arrivals</p>
              </div>
              <div className="p-2 rounded bg-light-surface-container-low">
                <p className="font-mono text-title-sm text-light-secondary tabular-nums">{openFoliosCount}</p>
                <p className="font-body text-[11px] text-light-on-surface-variant">Open Folios</p>
              </div>
              <div className="p-2 rounded bg-light-surface-container-low">
                <p className="font-mono text-title-sm text-status-maint tabular-nums">{activeHoldsCount}</p>
                <p className="font-body text-[11px] text-light-on-surface-variant">Maint / DND</p>
              </div>
              <div className="p-2 rounded bg-light-surface-container-low">
                <p className="font-mono text-title-sm text-light-primary tabular-nums">{unreadMessagesCount}</p>
                <p className="font-body text-[11px] text-light-on-surface-variant">Unread Chats</p>
              </div>
            </div>
          </div>
        </aside>

        {/* Right Conversation Area */}
        <section className="flex-1 min-w-0 min-h-0 flex flex-col bg-light-surface">
          {/* Active Role Context Bar */}
          <div className="px-6 py-3 border-b border-light-outline-variant bg-light-surface-container-lowest flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded bg-light-primary text-light-on-primary flex items-center justify-center shrink-0">
                <AppIcon name={activePersona.icon} size={17} strokeWidth={2.1} duotone />
              </div>
              <div className="min-w-0">
                <p className="font-headline text-title-sm text-light-on-surface truncate">
                  {activePersona.title}
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                  {activePersona.subtitle}
                </p>
              </div>
            </div>
            <span className="hidden sm:inline-flex items-center font-mono text-mono-sm text-light-on-surface-variant shrink-0">
              {messages.filter(m => !m.id.startsWith('welcome-')).length} turns
            </span>
          </div>

          {/* Scrollable Thread */}
          <div className="flex-1 min-h-0 overflow-y-auto px-6 py-5 space-y-4">
            {messages.map((msg, index) => {
              const isLast = index === messages.length - 1;
              return (
                <CopilotMessageBubble
                  key={msg.id}
                  message={msg}
                  personaTitle={activePersona.title}
                  isStreamingThis={isStreaming && isLast && msg.role === 'model'}
                />
              );
            })}
            <div ref={endRef} />
          </div>

          {/* Suggested Prompts & Input Composer */}
          <div className="px-6 py-4 border-t border-light-outline-variant bg-light-surface-container-low shrink-0 space-y-3">
            <div className="flex flex-wrap gap-2">
              {activePersona.quickPrompts.map((prompt, i) => (
                <button
                  key={i}
                  type="button"
                  disabled={isStreaming}
                  onClick={() => handleQuickPrompt(prompt)}
                  className="text-left px-3 py-1.5 rounded border border-light-outline-variant bg-light-surface-container-lowest hover:border-light-primary hover:text-light-primary text-light-on-surface-variant font-body text-body-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {prompt}
                </button>
              ))}
            </div>

            <form onSubmit={handleSubmit} className="flex items-end gap-2.5">
              <div className="flex-1 relative">
                <label htmlFor="copilot-input" className="sr-only">
                  Ask Desk Copilot
                </label>
                <textarea
                  ref={textareaRef}
                  id="copilot-input"
                  rows={2}
                  value={input}
                  onChange={e => setInput(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder={`Message ${activePersona.title}... (Enter to send, Shift+Enter for new line)`}
                  className="w-full resize-none rounded border border-light-outline-variant bg-light-surface-container-lowest px-3.5 py-2.5 font-body text-body-md text-light-on-surface placeholder:text-light-outline focus:border-light-primary focus:ring-2 focus:ring-light-primary/25 focus:outline-none"
                />
              </div>

              {isStreaming ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  className="h-[58px] px-4 rounded bg-light-error text-white hover:opacity-90 font-label text-label-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <AppIcon name="stop_circle" size={18} />
                  <span>Stop</span>
                </button>
              ) : (
                <button
                  type="submit"
                  disabled={!input.trim()}
                  className="h-[58px] px-5 rounded bg-light-primary text-light-on-primary hover:opacity-95 disabled:opacity-45 font-label text-label-lg inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-opacity"
                >
                  <AppIcon name="send" size={17} />
                  <span>Send</span>
                </button>
              )}
            </form>
          </div>
        </section>
      </div>
    </main>
  );
};
