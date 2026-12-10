'use client';

import { FaceSmileIcon } from '@heroicons/react/24/solid';
import type { ReceivedDataMessage } from '@livekit/components-core';
import { useDataChannel } from '@livekit/components-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslations } from '../lib/i18n';
import { emitMascot } from '../lib/mascot-events';
import type { ReactionMessage } from '../lib/types';
import { useDismiss } from '../lib/use-dismiss';

const TOPIC = 'reactions';
export const REACTION_PALETTE = ['👍', '❤️', '😂', '👏', '🎉', '🙋'];
const LIFETIME_MS = 2800;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

interface FloatingReaction {
  id: number;
  emoji: string;
  name: string;
  left: number;
}

interface ReactionsApi {
  /** Реакции, которые сейчас летят по экрану. */
  items: FloatingReaction[];
  /** Своя реакция: показать у себя и разослать остальным по data channel. */
  send: (emoji: string) => void;
}

const ReactionsContext = createContext<ReactionsApi | null>(null);

/**
 * Состояние реакций одной комнаты. Живёт внутри LiveKitRoom выше панели управления
 * и оверлея: чужие реакции приходят по data channel (свои туда не возвращаются),
 * свои добавляются напрямую.
 */
export function ReactionsProvider({
  selfName,
  children,
}: {
  selfName: string;
  children: ReactNode;
}) {
  const [items, setItems] = useState<FloatingReaction[]>([]);
  const common = useTranslations('Common');
  const counter = useRef(0);
  const timers = useRef(new Set<number>());

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((timer) => window.clearTimeout(timer));
  }, []);

  const push = useCallback((emoji: string, name: string) => {
    emitMascot({ type: 'reaction', emoji });
    const id = (counter.current += 1);
    setItems((prev) => [...prev, { id, emoji, name, left: 8 + Math.random() * 70 }]);
    const timer = window.setTimeout(() => {
      timers.current.delete(timer);
      setItems((prev) => prev.filter((item) => item.id !== id));
    }, LIFETIME_MS);
    timers.current.add(timer);
  }, []);

  const onMessage = useCallback(
    (msg: ReceivedDataMessage<typeof TOPIC>) => {
      try {
        const parsed = JSON.parse(decoder.decode(msg.payload)) as ReactionMessage;
        if (REACTION_PALETTE.includes(parsed.emoji)) {
          push(parsed.emoji, msg.from?.name || msg.from?.identity || common('participant'));
        }
      } catch {
        // чужой или битый пакет в этом топике
      }
    },
    [push, common],
  );
  const { send: sendData } = useDataChannel(TOPIC, onMessage);

  const send = useCallback(
    (emoji: string) => {
      push(emoji, selfName || common('you'));
      const payload: ReactionMessage = { emoji };
      sendData(encoder.encode(JSON.stringify(payload)), { reliable: false }).catch((e: unknown) =>
        console.warn('reaction send failed', e),
      );
    },
    [push, selfName, sendData, common],
  );

  const value = useMemo<ReactionsApi>(() => ({ items, send }), [items, send]);
  return <ReactionsContext.Provider value={value}>{children}</ReactionsContext.Provider>;
}

function useReactions(): ReactionsApi {
  const api = useContext(ReactionsContext);
  if (!api) {
    throw new Error('useReactions: нет ReactionsProvider выше по дереву');
  }
  return api;
}

/** Плавающие эмодзи поверх видео. */
export function ReactionsOverlay() {
  const { items } = useReactions();
  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
      {items.map((item) => (
        <div
          key={item.id}
          className="absolute bottom-24 flex animate-float-up flex-col items-center"
          style={{ left: `${item.left}%` }}
        >
          <span className="text-4xl drop-shadow">{item.emoji}</span>
          <span className="mt-2 rounded bg-black/60 px-2 py-[6px] text-[13px] text-white">
            {item.name}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Кнопка «Реакция» для панели управления: раскрывает палитру над собой. */
export function ReactionsButton() {
  const { send } = useReactions();
  const t = useTranslations('Reactions');
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, rootRef, close);

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        className="lk-button"
        aria-pressed={open}
        onClick={() => setOpen((v) => !v)}
      >
        <FaceSmileIcon className="h-5 w-5 shrink-0 text-ink-slate" />
        {/* Пока палитра открыта, подсказка над кнопкой её бы перекрыла */}
        <span className={open ? 'sr-only' : 'meet-tooltip'}>{t('button')}</span>
      </button>
      {open ? (
        <div className="fixed inset-x-4 bottom-[84px] z-30 flex justify-center gap-2 rounded border border-line bg-canvas p-2 shadow-popover md:absolute md:inset-x-auto md:bottom-full md:left-1/2 md:mb-2 md:-translate-x-1/2">
          {REACTION_PALETTE.map((emoji) => (
            <button
              key={emoji}
              type="button"
              title={t('send')}
              onClick={() => {
                close();
                send(emoji);
              }}
              className="h-10 w-10 rounded text-2xl leading-none hover:bg-canvas-card"
            >
              {emoji}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
