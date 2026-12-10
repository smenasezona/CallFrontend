'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from '../lib/i18n';
import { emitMascot } from '../lib/mascot-events';
import Button from './Button';

const COPIED_MS = 1800;

export default function CopyLink({
  value,
  label,
  compact = false,
}: {
  value: string;
  /** Подпись кнопки, по умолчанию «Скопировать ссылку». */
  label?: string;
  compact?: boolean;
}) {
  const t = useTranslations('CopyLink');
  const [copied, setCopied] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      emitMascot({ type: 'copied' });
      window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => setCopied(false), COPIED_MS);
    } catch {
      // Без clipboard API (http не на localhost, старый браузер): пусть скопируют руками.
      window.prompt(t('prompt'), value);
    }
  }

  return (
    <Button onClick={copy} variant={compact ? 'secondary' : 'brand'} size={compact ? 'sm' : 'md'}>
      {copied ? t('copied') : (label ?? t('copy'))}
    </Button>
  );
}
