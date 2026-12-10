'use client';

import { MediaDeviceSelect } from '@livekit/components-react';
import { useCallback, useRef, useState } from 'react';
import { canSelectAudioOutput, saveAudioInput, saveAudioOutput } from '../lib/devices';
import { useTranslations } from '../lib/i18n';
import { useDismiss } from '../lib/use-dismiss';

// Меню у кнопки микрофона: микрофон и динамики в одном поповере, как в Meet/Zoom.
// Стандартный MediaDeviceMenu умеет только один тип устройств либо фиксированный набор
// без динамиков, поэтому собираем своё на тех же классах lk-*. Корень и есть
// .lk-button-group-menu: кнопка должна быть его прямым потомком, иначе стили LiveKit
// для стрелки не применятся и кнопка выйдет шире соседней у камеры.
export default function AudioDeviceMenu({ className }: { className: string }) {
  const [open, setOpen] = useState(false);
  const [withOutput] = useState(canSelectAudioOutput);
  const t = useTranslations('Devices');
  const rootRef = useRef<HTMLDivElement>(null);
  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, rootRef, close);

  return (
    <div ref={rootRef} className={className}>
      <button
        type="button"
        className="lk-button lk-button-menu"
        aria-pressed={open}
        aria-label={t('audioSettings')}
        onClick={() => setOpen((v) => !v)}
      />
      {/* Панель управления внизу экрана, поэтому меню раскрывается вверх. */}
      <div
        className="lk-device-menu"
        style={{ visibility: open ? 'visible' : 'hidden', top: 'auto', bottom: '100%' }}
      >
        <div className="lk-device-menu-heading">{t('microphone')}</div>
        {/* Выбор запоминаем (lib/devices.ts): при следующем входе те же микрофон и динамики */}
        <MediaDeviceSelect kind="audioinput" onActiveDeviceChange={saveAudioInput} />
        {withOutput ? (
          <>
            <div className="lk-device-menu-heading">{t('speakers')}</div>
            <MediaDeviceSelect kind="audiooutput" onActiveDeviceChange={saveAudioOutput} />
          </>
        ) : null}
      </div>
    </div>
  );
}
