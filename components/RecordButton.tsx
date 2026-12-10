'use client';

import { StopIcon } from '@heroicons/react/24/solid';
import { useTranslations } from '../lib/i18n';
import RecordIcon from './RecordIcon';
import { useRecording } from './Recording';

const ICON = 'h-5 w-5 shrink-0';

/**
 * Кнопка записи в панели управления. Любой участник может начать и остановить: хоста в
 * анонимных звонках нет. Пока идёт запись, кнопка красная (стиль по data-meet-recording в
 * app/globals.css), пока ждём ответа LiveKit, выключена.
 */
export default function RecordButton() {
  const { enabled, isRecording, pending, toggle } = useRecording();
  const t = useTranslations('Recording');
  if (!enabled) {
    return null;
  }
  const label = pending
    ? pending === 'start'
      ? t('starting')
      : t('stopping')
    : isRecording
      ? t('stop')
      : t('start');

  return (
    <button
      type="button"
      className="lk-button"
      data-meet-recording={isRecording}
      aria-pressed={isRecording}
      disabled={pending !== null}
      onClick={toggle}
    >
      {isRecording ? <StopIcon className={ICON} /> : <RecordIcon className={ICON} />}
      <span className="meet-tooltip">{label}</span>
    </button>
  );
}
