import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import MeetingClient from '../../components/MeetingClient';
import { captionsEnabled } from '../../lib/captions';
import { errorMessage } from '../../lib/http';
import { getTranslations } from '../../lib/i18n';
import { roomLink } from '../../lib/links';
import { roomState } from '../../lib/livekit';
import { recordingEnabled } from '../../lib/recording';
import { openGraph } from '../../lib/metadata';
import { isRoomId } from '../../lib/room-id';
import type { RoomInfo } from '../../lib/types';

export const dynamic = 'force-dynamic';

// Превью ссылки на встречу в мессенджерах, metadataBase и twitter:card из app/layout.tsx.
const t = getTranslations('Meta');

export const metadata: Metadata = {
  title: t('pageTitle', { page: t('invite') }),
  description: t('inviteDescription'),
  openGraph: openGraph(t('invite'), t('inviteDescription')),
};

export default async function RoomPage({ params }: { params: Promise<{ roomId: string }> }) {
  const roomId = (await params).roomId.toLowerCase();
  if (!isRoomId(roomId)) {
    notFound();
  }

  // LiveKit недоступен: страницу всё равно показываем, ошибка всплывёт при входе.
  const state = await roomState(roomId).catch((e: unknown) => {
    console.warn(`room ${roomId}: LiveKit state unavailable: ${errorMessage(e)}`);
    return { online: 0, takenColors: [] };
  });
  const room: RoomInfo = {
    room_id: roomId,
    link: roomLink(await headers(), roomId),
    participants_online: state.online,
    taken_colors: state.takenColors,
    recording_enabled: recordingEnabled(),
    captions_enabled: captionsEnabled(),
  };
  return <MeetingClient initialRoom={room} />;
}
