'use client';

import { useTranslations } from '../lib/i18n';
import Button, { ButtonLink } from './Button';
import CardScreen from './CardScreen';

// Экраны после звонка: вышел сам, комната закрылась, соединение оборвалось. Заголовок, текст и
// кнопка возврата у каждого свои (ключи `${variant}Title` и т. д. в группе Ended словаря),
// кнопка «Создать свою встречу» общая.
export type EndedVariant = 'left' | 'closed' | 'error';

export default function EndedScreen({
  variant,
  detail,
  onRejoin,
}: {
  variant: EndedVariant;
  /** Причина обрыва от LiveKit (имя DisconnectReason), только у variant error. */
  detail?: string;
  onRejoin: () => void;
}) {
  const t = useTranslations('Ended');
  const common = useTranslations('Common');
  return (
    <CardScreen title={t(`${variant}Title`)}>
      <p className="mt-4 text-base leading-[22px]">{t(`${variant}Text`)}</p>
      {detail ? (
        <p className="mt-2 break-words text-sm text-ink-muted">{t('reason', { reason: detail })}</p>
      ) : null}
      <div className="mt-6 flex flex-col gap-3 border-t border-line pt-6">
        <Button onClick={onRejoin}>{t(`${variant}Again`)}</Button>
        <ButtonLink href="/">{common('createOwn')}</ButtonLink>
      </div>
    </CardScreen>
  );
}
