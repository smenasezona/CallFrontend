'use client';

import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { clampShare, DEFAULT_SHARE, KEY_STEP, MAX_SHARE, MIN_SHARE } from '../lib/carousel-width';
import { useTranslations } from '../lib/i18n';

// Ручка между списком участников и фокусом в фокус-раскладке (стили в .meet-resizer,
// app/globals.css): тянется мышью и пальцем, стрелки ← → двигают с клавиатуры, двойной
// клик возвращает ширину по умолчанию. Отдаёт долю ширины раскладки; commit = true, когда
// пользователь отпустил ручку, в этот момент родитель сохраняет выбор.

type Drag = { x: number; share: number; last: number; width: number };

// Ширина раскладки без паддингов: доля считается от неё, как проценты в grid-template-columns.
function layoutWidth(handle: HTMLElement): number {
  const grid = handle.parentElement ?? handle;
  const style = getComputedStyle(grid);
  return grid.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
}

export default function CarouselResizer({
  share,
  onChange,
}: {
  share: number;
  onChange: (share: number, commit: boolean) => void;
}) {
  const t = useTranslations('Layout');
  const drag = useRef<Drag | null>(null);
  const [dragging, setDragging] = useState(false);

  function onPointerDown(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) {
      return;
    }
    // Иначе начинается выделение текста по соседству
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, share, last: share, width: layoutWidth(e.currentTarget) };
    setDragging(true);
  }

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) {
      return;
    }
    d.last = clampShare(d.share + (e.clientX - d.x) / d.width, d.width);
    onChange(d.last, false);
  }

  function onPointerUp() {
    const d = drag.current;
    if (!d) {
      return;
    }
    drag.current = null;
    setDragging(false);
    onChange(d.last, true);
  }

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    const next = {
      ArrowLeft: share - KEY_STEP,
      ArrowRight: share + KEY_STEP,
      Home: MIN_SHARE,
      End: MAX_SHARE,
    }[e.key];
    if (next === undefined) {
      return;
    }
    e.preventDefault();
    onChange(clampShare(next, layoutWidth(e.currentTarget)), true);
  }

  return (
    <div
      className="meet-resizer"
      role="separator"
      aria-orientation="vertical"
      aria-label={t('carouselWidth')}
      aria-valuemin={Math.round(MIN_SHARE * 100)}
      aria-valuemax={Math.round(MAX_SHARE * 100)}
      aria-valuenow={Math.round(share * 100)}
      tabIndex={0}
      data-dragging={dragging || undefined}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      onKeyDown={onKeyDown}
      onDoubleClick={(e) => onChange(clampShare(DEFAULT_SHARE, layoutWidth(e.currentTarget)), true)}
    />
  );
}
