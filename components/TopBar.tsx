'use client';

import { useParticipants } from '@livekit/components-react';
import { useTranslations } from '../lib/i18n';
import { displayLink } from '../lib/links';
import { isPerson } from '../lib/participants';
import type { RoomInfo } from '../lib/types';
import { CaptionsBadge } from './Captions';
import CopyLink from './CopyLink';
import Logo from './Logo';
import { RecordingBadge } from './Recording';

export default function TopBar({ room }: { room: RoomInfo }) {
  // Агент субтитров в комнате не человек, в счётчике его нет.
  const people = useParticipants().filter(isPerson).length;
  const t = useTranslations('TopBar');

  return (
    <header className="flex h-16 items-center gap-4 border-b border-line bg-canvas px-4">
      <div className="hidden items-center gap-4 self-stretch sm:flex">
        <Logo height={20} />
        <div className="h-8 w-px bg-line" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-3">
          <div className="truncate text-base font-medium tracking-[-0.01em]">{t('title')}</div>
          <RecordingBadge />
          <CaptionsBadge />
        </div>
        <div className="truncate text-[13px] text-ink-muted">
          {displayLink(room.link)} · {t('participants', { count: people })}
        </div>
      </div>
      <CopyLink value={room.link} compact label={t('copyLink')} />
    </header>
  );
}
