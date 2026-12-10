'use client';

import { DocumentTextIcon } from '@heroicons/react/24/solid';
import { useLayoutContext } from '@livekit/components-react';
import { useTranslations } from '../lib/i18n';
import { useCaptions } from './Captions';
import CaptionsIcon from './CaptionsIcon';

const ICON = 'h-5 w-5 shrink-0';

/**
 * Кнопка субтитров в панели управления: включает и выключает их для всей комнаты. Любой
 * участник может, хоста в анонимных звонках нет. Пока субтитры идут, кнопка синяя (стиль по
 * data-meet-captions в app/globals.css), пока ждём агента, выключена.
 */
export default function CaptionsButton() {
  const { enabled, active, pending, toggle } = useCaptions();
  const t = useTranslations('Captions');
  if (!enabled) {
    return null;
  }
  const label = pending
    ? pending === 'start'
      ? t('starting')
      : t('stopping')
    : active
      ? t('stop')
      : t('start');

  return (
    <button
      type="button"
      className="lk-button"
      data-meet-captions={active}
      aria-pressed={pending ? undefined : active}
      disabled={pending !== null}
      onClick={() => void toggle()}
    >
      <CaptionsIcon className={ICON} />
      <span className="meet-tooltip">{label}</span>
    </button>
  );
}

/**
 * Кнопка панели транскрипта: открывает её справа вместо чата, как чат вместо неё. Пока
 * панель открыта, кнопка не исчезает, даже если агент ушёл и включать некому: иначе закрыть
 * панель можно было бы только крестиком внутри неё.
 */
export function TranscriptButton() {
  const { enabled, active, panelOpen, setPanelOpen } = useCaptions();
  const layoutContext = useLayoutContext();
  const t = useTranslations('Captions');
  // Панель есть и там, где субтитры не настроены (enabled false), если агент в комнате: читать
  // реплики можно, а выключать нечем, кнопки «Субтитры» без сервиса нет. Так и задумано.
  if (!enabled && !active && !panelOpen) {
    return null;
  }
  return (
    <button
      type="button"
      className="lk-button"
      aria-pressed={panelOpen}
      onClick={() => {
        if (!panelOpen) {
          layoutContext.widget.dispatch?.({ msg: 'hide_chat' });
        }
        setPanelOpen((open) => !open);
      }}
    >
      <DocumentTextIcon className={`${ICON} text-ink-slate`} />
      <span className="meet-tooltip">{t('transcript')}</span>
    </button>
  );
}
