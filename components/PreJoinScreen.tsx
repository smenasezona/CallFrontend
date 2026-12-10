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
    <main className="min-h-dvh px-4 py-8">
      <div className="mx-auto w-full max-w-[960px]">
        <Logo />

        <header className="mt-8 flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-[32px] font-medium leading-[1.2] tracking-[-0.02em] sm:text-[40px]">
              {t('title')}
            </h1>
            <p className="mt-2 text-sm text-ink-slate">
              {displayLink(room.link)} · {status}
            </p>
          </div>
          <CopyLink value={room.link} compact />
        </header>

        <div
          data-lk-theme="default"
          className="mt-6 rounded border border-line bg-canvas"
          style={avatarStyle}
        >
          <PreJoin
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

        {error ? (
          <p className="mt-4 rounded border border-line px-4 py-3 text-sm text-danger">{error}</p>
        ) : null}

        <p className="mt-6 text-sm text-ink-muted">{t('note')}</p>
      </div>
    </main>
  );
}
