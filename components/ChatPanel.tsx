'use client';

import { ChatBubbleLeftRightIcon, XMarkIcon } from '@heroicons/react/24/solid';
import { useChat, useLayoutContext } from '@livekit/components-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatTime, groupMessages } from '../lib/chat';
import { useTranslations } from '../lib/i18n';
import { emitMascot } from '../lib/mascot-events';

const NEAR_BOTTOM_PX = 80;

export default function ChatPanel({ hidden }: { hidden: boolean }) {
  const { chatMessages, send, isSending } = useChat();
  const layoutContext = useLayoutContext();
  const t = useTranslations('Chat');
  const [draft, setDraft] = useState('');
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const readCount = useRef(0);
  const seenCount = useRef(0);

  const scrollToBottom = useCallback(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
    setHasNewBelow(false);
  }, []);

  // Новое сообщение: докручиваем, если читатель был внизу или сообщение своё,
  // иначе показываем кнопку «Новые сообщения».
  useEffect(() => {
    const el = listRef.current;
    if (!el) {
      return;
    }
    const added = chatMessages.length - seenCount.current;
    seenCount.current = chatMessages.length;
    if (added <= 0) {
      return;
    }
    const lastMine = chatMessages[chatMessages.length - 1]?.from?.isLocal ?? false;
    if (!lastMine) {
      emitMascot({ type: 'chat' });
    }
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (hidden || lastMine || nearBottom) {
      el.scrollTop = el.scrollHeight;
    } else {
      setHasNewBelow(true);
    }
  }, [chatMessages, hidden]);

  useEffect(() => {
    if (!hidden) {
      scrollToBottom();
      inputRef.current?.focus();
    }
  }, [hidden, scrollToBottom]);

  // Счётчик непрочитанных на кнопке «Чат»: стандартный Chat LiveKit вёл его сам,
  // у своей панели это надо делать руками через layout context.
  // Диспатчим только при смене числа: useCreateLayoutContext отдаёт новый объект на каждый
  // рендер, а редьюсер LiveKit на unread_msg всегда возвращает новое состояние, поэтому
  // безусловный dispatch зацикливал перерисовку комнаты («Maximum update depth exceeded»).
  useEffect(() => {
    if (!hidden) {
      readCount.current = chatMessages.length;
    }
    const unread = hidden ? Math.max(0, chatMessages.length - readCount.current) : 0;
    const { widget } = layoutContext;
    if (widget.state?.unreadMessages !== unread) {
      widget.dispatch?.({ msg: 'unread_msg', count: unread });
    }
  }, [chatMessages.length, hidden, layoutContext]);

  async function submit() {
    const text = draft.trim();
    if (!text || isSending) {
      return;
    }
    setDraft('');
    try {
      await send(text);
    } catch (e) {
      console.warn('chat send failed', e);
    }
  }

  const groups = useMemo(() => groupMessages(chatMessages), [chatMessages]);

  return (
    <aside
      className={`meet-chat ${hidden ? 'hidden' : 'flex'} absolute inset-x-0 top-0 z-20 flex-col border-l border-line bg-canvas lg:static lg:w-[360px] lg:shrink-0`}
      style={{ bottom: 'var(--lk-control-bar-height)' }}
      aria-label={t('title')}
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line pl-4 pr-2">
        <div className="text-base font-medium tracking-[-0.01em]">{t('title')}</div>
        <button
          type="button"
          onClick={() => layoutContext.widget.dispatch?.({ msg: 'hide_chat' })}
          aria-label={t('close')}
          className="flex h-10 w-10 items-center justify-center rounded hover:bg-canvas-card"
        >
          <XMarkIcon className="h-5 w-5 text-ink-slate" />
        </button>
      </div>

      <div className="relative min-h-0 flex-1">
        <div
          ref={listRef}
          className="h-full overflow-y-auto px-4 py-4"
          onScroll={(e) => {
            const el = e.currentTarget;
            if (el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX) {
              setHasNewBelow(false);
            }
          }}
        >
          {groups.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <div className="flex h-10 w-10 items-center justify-center rounded bg-canvas-muted">
                <ChatBubbleLeftRightIcon className="h-6 w-6 text-ink-slate" />
              </div>
              <div className="mt-4 text-base font-medium">{t('emptyTitle')}</div>
              <p className="mt-2 max-w-[260px] text-sm leading-5 text-ink-muted">
                {t('emptyText')}
              </p>
            </div>
          ) : (
            <ol className="flex flex-col gap-4">
              {groups.map((group) => (
                <li key={group.key}>
                  <div className="flex items-baseline gap-2">
                    <span
                      className={`truncate text-sm font-medium ${group.mine ? 'text-action' : 'text-ink'}`}
                    >
                      {group.author}
                    </span>
                    <span className="shrink-0 text-[13px] text-ink-muted">
                      {formatTime(group.timestamp)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-col gap-1">
                    {group.messages.map((msg) => (
                      <p
                        key={msg.id}
                        className="whitespace-pre-wrap break-words text-sm leading-5 text-ink"
                      >
                        {msg.message}
                      </p>
                    ))}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>

        {hasNewBelow ? (
          <button
            type="button"
            onClick={scrollToBottom}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 rounded border border-line bg-canvas px-3 py-[6px] text-[13px] font-medium text-ink shadow-popover hover:bg-canvas-card"
          >
            {t('newBelow')}
          </button>
        ) : null}
      </div>

      <form
        className="flex shrink-0 gap-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <input
          ref={inputRef}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={t('placeholder')}
          maxLength={2000}
          autoComplete="off"
          className="h-12 min-w-0 flex-1 rounded border border-line-strong bg-canvas px-4 text-sm text-ink outline-none placeholder:text-ink-disabled focus:border-action focus:ring-1 focus:ring-action"
        />
        <button
          type="submit"
          disabled={isSending || !draft.trim()}
          className="h-12 shrink-0 rounded bg-action px-4 text-sm font-medium text-white hover:bg-action-hover active:bg-action-pressed disabled:bg-action-disabled"
        >
          {t('send')}
        </button>
      </form>
    </aside>
  );
}
