import React, { useState } from 'react';
import type { CopilotMessage } from '../types';
import { AppIcon } from './AppIcon';

function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-light-on-surface">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-light-surface-container font-mono text-[12px] text-light-primary"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedModelText({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    blocks.push(
      <ul key={`${keyPrefix}-list`} className="my-1.5 pl-4 space-y-1 list-disc">
        {listItems.map((item, i) => (
          <li key={i} className="text-body-md leading-relaxed">
            {renderInlineFormatting(item)}
          </li>
        ))}
      </ul>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList(`empty-${idx}`);
      return;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(bulletMatch[1]);
      return;
    }

    const numMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (numMatch) {
      listItems.push(numMatch[1]);
      return;
    }

    flushList(`line-${idx}`);

    const headingMatch = trimmed.match(/^#{1,3}\s+(.*)$/);
    if (headingMatch) {
      blocks.push(
        <p key={`h-${idx}`} className="font-headline text-title-sm text-light-on-surface mt-2 mb-1">
          {renderInlineFormatting(headingMatch[1])}
        </p>
      );
      return;
    }

    blocks.push(
      <p key={`p-${idx}`} className="text-body-md leading-relaxed my-1">
        {renderInlineFormatting(trimmed)}
      </p>
    );
  });

  flushList('end');

  return <div className="space-y-0.5">{blocks}</div>;
}

interface CopilotMessageBubbleProps {
  message: CopilotMessage;
  personaTitle: string;
  isStreamingThis?: boolean;
}

export const CopilotMessageBubble: React.FC<CopilotMessageBubbleProps> = ({
  message,
  personaTitle,
  isStreamingThis = false,
}) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    if (!message.text) return;
    navigator.clipboard?.writeText(message.text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  if (message.role === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-md bg-light-primary text-light-on-primary px-4 py-3 shadow-xs">
          <p className="font-body text-body-md whitespace-pre-wrap leading-relaxed">{message.text}</p>
          <div className="mt-1.5 flex items-center justify-end gap-2">
            <span className="font-mono text-[11px] text-light-on-primary/75 tabular-nums">
              Desk · {message.time}
            </span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex justify-start">
      <div
        className={`max-w-[90%] rounded-md border px-4 py-3 ${
          message.isError
            ? 'bg-light-error-container/50 border-light-error/30 text-light-on-error-container'
            : 'bg-light-surface-container-lowest border-light-outline-variant text-light-on-surface'
        }`}
      >
        <div className="flex items-center justify-between gap-4 mb-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <AppIcon
              name={message.isError ? 'error_outline' : 'voice_chat'}
              size={16}
              duotone
              className={message.isError ? 'text-light-error' : 'text-light-primary'}
            />
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant truncate">
              {personaTitle}
            </span>
            {message.model && !message.isError && (
              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-light-surface-container text-light-on-surface-variant shrink-0">
                {message.model === 'gemini-3.1-flash-lite' ? 'Fast' : 'Standard'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
              {message.time}
            </span>
            {message.text && !isStreamingThis && !message.isError && (
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-light-on-surface-variant hover:bg-light-surface-container hover:text-light-primary transition-colors cursor-pointer"
                title="Copy message"
              >
                <AppIcon name={copied ? 'check' : 'content_copy'} size={14} />
                <span className="font-label text-[11px]">{copied ? 'Copied' : 'Copy'}</span>
              </button>
            )}
          </div>
        </div>

        {message.text ? (
          message.isError ? (
            <p className="font-body text-body-md leading-relaxed">{message.text}</p>
          ) : (
            <FormattedModelText text={message.text} />
          )
        ) : (
          <div className="flex items-center gap-2 py-1 text-light-on-surface-variant">
            <span className="w-2 h-2 rounded-full bg-light-primary animate-pulse" />
            <span className="font-body text-body-sm">Reviewing live property context...</span>
          </div>
        )}

        {isStreamingThis && message.text && (
          <span
            className="inline-block w-1.5 h-4 ml-1 align-middle bg-light-primary animate-pulse"
            aria-hidden="true"
          />
        )}
      </div>
    </div>
  );
};
