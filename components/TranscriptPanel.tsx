'use client';

import {
  ClipboardDocumentIcon,
  DocumentTextIcon,
  EyeIcon,
  EyeSlashIcon,
  XMarkIcon,
} from '@heroicons/react/24/solid';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslations } from '../lib/i18n';
import { formatTime, groupSegments, transcriptText } from '../lib/transcript';
import { useCaptions, useTranscript } from './Captions';

const NEAR_BOTTOM_PX = 80;
const COPIED_MS = 2000;
const HEADER_BUTTON = 'flex h-10 w-10 items-center justify-center rounded hover:bg-canvas-card';

/**
 * Панель транскрипта: реплики с момента входа, по группам «говорящий · время», как чат.
 * Незаконченная реплика серая и дописывается на месте. Делит правую колонку с чатом:
 * открыта либо она, либо он (MeetingLayout). Кнопки в шапке: показывать ли субтитры поверх
 * видео (свой выбор каждого участника) и скопировать финальный текст.
 */
export default function TranscriptPanel({ hidden }: { hidden: boolean }) {
  const { active, state, setPanelOpen, overlayVisible, setOverlayVisible } = useCaptions();
  const { segments, selfIdentity } = useTranscript();
  const t = useTranslations('Transcript');
  const common = useTranslations('Common');
  const broken = active && state === 'error';
  const [hasNewBelow, setHasNewBelow] = useState(false);
  const [copied, setCopied] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const seenCount = useRef(0);
  const lastId = useRef<string | null>(null);
  const copiedTimer = useRef<number | undefined>(undefined);

  const scrollToBottom = useCallback(() => {
    const el = listRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
    setHasNewBelow(false);
  }, []);

  // Новая реплика: докручиваем, если читатель был внизу, иначе кнопка «Новые реплики».
  // Обновления текущей реплики список не дёргают.
  useEffect(() => {
    const el = listRef.current;
    if (!el) {
      return;
    }
    // Новая реплика всегда в конце (список по времени появления). При переполнении
    // (MAX_SEGMENTS) длина не растёт, уходит старый финал, поэтому смотрим и на последний id.
    const last = segments[segments.length - 1]?.id ?? null;
    const added = segments.length - seenCount.current;
    const appended = added > 0 || (added === 0 && last !== null && last !== lastId.current);
    seenCount.current = segments.length;
    lastId.current = last;
    if (added < 0) {
      // Реплику отозвали (пустой финал): кнопка «Новые реплики» от неё больше не нужна.
      // Если отозвали одну из нескольких новых, кнопка тоже уйдёт; это реже и безобиднее.
      setHasNewBelow(false);
      return;
    }
    if (!appended || hidden) {
      return; // у скрытой панели scrollHeight равен 0, при открытии её докрутит scrollToBottom()
    }
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_BOTTOM_PX;
    if (nearBottom) {
      el.scrollTop = el.scrollHeight;
    } else {
      setHasNewBelow(true);
    }
  }, [segments, hidden]);

  useEffect(() => {
    if (!hidden) {
      scrollToBottom();
    }
  }, [hidden, scrollToBottom]);

  useEffect(() => () => window.clearTimeout(copiedTimer.current), []);

  // Пока панель скрыта, группы и текст не считаем: при открытии пересчёт за один рендер.
  const groups = useMemo(
    () => (hidden ? [] : groupSegments(segments, selfIdentity)),
    [segments, selfIdentity, hidden],
  );
  const text = useMemo(() => (hidden ? '' : transcriptText(segments)), [segments, hidden]);

  const copy = useCallback(async () => {
    if (!text) {
      return;
    }
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.clearTimeout(copiedTimer.current);
      copiedTimer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
    } catch (e) {
      console.warn('transcript copy failed', e);
    }
  }, [text]);

  return (
    <aside
      className={`meet-transcript ${hidden ? 'hidden' : 'flex'} absolute inset-x-0 top-0 z-20 flex-col border-l border-line bg-canvas lg:static lg:w-[360px] lg:shrink-0`}
      style={{ bottom: 'var(--lk-control-bar-height)' }}
      aria-label={t('ariaLabel')}
    >
      <div className="flex h-14 shrink-0 items-center justify-between border-b border-line pl-4 pr-2">
        <div className="text-base font-medium tracking-[-0.01em]">{t('title')}</div>
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => setOverlayVisible(!overlayVisible)}
            aria-pressed={overlayVisible}
            aria-label={overlayVisible ? t('hideOverlay') : t('showOverlay')}
            title={overlayVisible ? t('hideOverlay') : t('showOverlay')}
            className={HEADER_BUTTON}
          >
            {overlayVisible ? (
              <EyeIcon className="h-5 w-5 text-ink-slate" />
            ) : (
              <EyeSlashIcon className="h-5 w-5 text-ink-slate" />
            )}
          </button>
          <button
            type="button"
            onClick={() => void copy()}
            disabled={!text}
            aria-label={t('copy')}
            title={copied ? t('copied') : t('copy')}
            className={`${HEADER_BUTTON} disabled:opacity-50 disabled:hover:bg-transparent`}
          >
            <ClipboardDocumentIcon
              className={`h-5 w-5 ${copied ? 'text-success' : 'text-ink-slate'}`}
            />
          </button>
          <button
            type="button"
            onClick={() => setPanelOpen(false)}
            aria-label={t('close')}
            className={HEADER_BUTTON}
          >
            <XMarkIcon className="h-5 w-5 text-ink-slate" />
          </button>
        </div>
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
                <DocumentTextIcon className="h-6 w-6 text-ink-slate" />
              </div>
              <div className="mt-4 text-base font-medium">
                {broken ? t('brokenTitle') : active ? t('silenceTitle') : t('offTitle')}
              </div>
              <p className="mt-2 max-w-[260px] text-sm leading-5 text-ink-muted">
                {broken ? t('brokenText') : active ? t('silenceText') : t('offText')}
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
                      {group.mine ? common('you') : group.name}
                    </span>
                    <span className="shrink-0 text-[13px] text-ink-muted">
                      {formatTime(group.startedAt)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-col gap-1">
                    {group.segments.map((segment) => (
                      <p
                        key={segment.id}
                        data-final={segment.final}
                        className={`whitespace-pre-wrap break-words text-sm leading-5 ${segment.final ? 'text-ink' : 'text-ink-muted'}`}
                      >
                        {segment.text}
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
    </aside>
  );
}
