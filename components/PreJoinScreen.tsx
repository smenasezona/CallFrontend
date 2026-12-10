'use client';

import type { LocalUserChoices } from '@livekit/components-react';
import { useMemo, type CSSProperties } from 'react';
import type { MeetChoices } from '../lib/devices';
import { avatarColors, getAvatarSeed, pickColor } from '../lib/avatar';
import { useTranslations } from '../lib/i18n';
import { displayLink } from '../lib/links';
import type { RoomInfo } from '../lib/types';
import CopyLink from './CopyLink';
import Logo from './Logo';
import PreJoin from './PreJoin';

// Значения для первого визита. Дальше имя и устройства берутся из localStorage
// (usePersistentUserChoices в PreJoin, ключ lk-user-choices; туда же пишется смена
// устройства в звонке, lib/devices.ts), они важнее этих.
const PREJOIN_DEFAULTS: Partial<LocalUserChoices> = {
  username: '',
  videoEnabled: true,
  audioEnabled: true,
};

export default function PreJoinScreen({
  room,
  busy,
  error,
  onJoin,
}: {
  room: RoomInfo;
  busy: boolean;
  error: string | null;
  onJoin: (choices: MeetChoices) => void;
}) {
  // Превью с выключенной камерой рисует сам PreJoin, цвета аватара подставляем через CSS,
  // см. .lk-camera-off-note в app/globals.css
  // Тот же цвет браузер попросит у сервера при входе (MeetingClient)
  const avatarStyle = useMemo(
    () => avatarColors(pickColor(getAvatarSeed(), room.taken_colors)) as CSSProperties,
    [room.taken_colors],
  );

  const t = useTranslations('PreJoin');
  const status =
    room.participants_online > 0 ? t('online', { count: room.participants_online }) : t('empty');

  return (
    <main className="min-h-dvh px-4 sm:px-8">
      <div className="mx-auto w-full max-w-[1120px]">
        <header className="flex h-20 items-center justify-between gap-4">
          <Logo />
          <CopyLink value={room.link} compact />
        </header>

        <div data-lk-theme="default" className="py-8 lg:py-16" style={avatarStyle}>
          <PreJoin
            header={
              <div>
                <div className="text-sm font-medium tracking-[-0.01em] text-ink-slate">
                  {t('eyebrow')}
                </div>
                <h1 className="mt-4 text-h2-sm sm:text-h2">{t('title')}</h1>
                <p className="mt-4 break-words text-sm text-ink-slate">
                  {displayLink(room.link)} · {status}
                </p>
              </div>
            }
            footer={
              <>
                {error ? (
                  <p className="rounded border border-line px-4 py-3 text-sm text-danger">
                    {error}
                  </p>
                ) : null}
                <p className="border-t border-line pt-4 text-sm text-ink-muted">{t('note')}</p>
              </>
            }
            defaults={PREJOIN_DEFAULTS}
            joinLabel={busy ? t('joining') : t('join')}
            userLabel={t('name')}
            micLabel={t('microphone')}
            camLabel={t('camera')}
            onSubmit={(choices) => {
              if (!busy) {
                onJoin(choices);
              }
            }}
            onError={(e) => console.warn('prejoin device error', e)}
          />
        </div>
      </div>
    </main>
  );
}
