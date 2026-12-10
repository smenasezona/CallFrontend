'use client';

import { useEffect, useReducer } from 'react';
import { nextOverlayExpiry, overlayLines } from '../lib/transcript';
import { useTranscript } from './Captions';

/**
 * Реплики поверх видео, над панелью управления: последние две, не старше пяти секунд.
 * Промежуточные варианты дописываются на месте. Реплика уходит сама по таймеру, поэтому
 * компонент перерисовывает себя в момент, когда истекает старшая из показанных. Без
 * aria-live: промежуточный текст меняется несколько раз в секунду, скринридер зачитывал бы
 * каждую правку; панель транскрипта для чтения удобнее.
 */
export default function CaptionsOverlay() {
  const { segments, overlayVisible } = useTranscript();
  const [tick, rerender] = useReducer((n: number) => n + 1, 0);
  const lines = overlayVisible ? overlayLines(segments, Date.now()) : [];

  // Таймер взводится заново от новых реплик и от своего же срабатывания (tick): после ухода
  // старшей строки надо назначить уход следующей. Чужие перерисовки его не трогают. Пока
  // оверлей скрыт, таймер не нужен: при показе эффект перезапустится и взведёт его заново.
  useEffect(() => {
    if (!overlayVisible) {
      return;
    }
    const expiry = nextOverlayExpiry(segments, Date.now());
    if (expiry === null) {
      return;
    }
    const timer = window.setTimeout(rerender, Math.max(0, expiry - Date.now()) + 20);
    return () => window.clearTimeout(timer);
  }, [segments, tick, overlayVisible]);

  if (lines.length === 0) {
    return null;
  }

  return (
    <div
      className="pointer-events-none absolute inset-x-0 z-10 flex justify-center px-4"
      style={{ bottom: 'calc(var(--lk-control-bar-height) + 16px)' }}
    >
      <div className="meet-captions max-w-[720px] rounded bg-black/70 px-4 py-3 text-base leading-6 text-white">
        {lines.map((segment) => (
          <p key={segment.id} className="break-words">
            <span className="text-white/70">{segment.name}: </span>
            {segment.text}
          </p>
        ))}
      </div>
    </div>
  );
}
