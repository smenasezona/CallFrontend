'use client';

import { useEffect } from 'react';
import Button, { ButtonLink } from '../components/Button';
import CardScreen from '../components/CardScreen';
import { useTranslations } from '../lib/i18n';
import { emitMascot } from '../lib/mascot-events';

// Граница ошибок рендера: вместо стандартной пустой страницы Next тот же экран-карточка,
// что у «Вы вышли» и «Такой встречи нет». reset перерисовывает сегмент заново.
export default function ErrorScreen({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const t = useTranslations('Error');
  const common = useTranslations('Common');
  useEffect(() => {
    console.error(error);
    emitMascot({ type: 'error' });
  }, [error]);

  return (
    <CardScreen title={t('title')}>
      <p className="mt-4 text-base leading-[22px]">{t('text')}</p>
      <div className="mt-6 flex flex-col gap-3 border-t border-line pt-6">
        <Button variant="brand" onClick={reset}>
          {t('retry')}
        </Button>
        <ButtonLink href="/">{common('createOwn')}</ButtonLink>
      </div>
    </CardScreen>
  );
}
