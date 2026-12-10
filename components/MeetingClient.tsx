'use client';

import { DisconnectReason } from 'livekit-client';
import dynamic from 'next/dynamic';
import { useCallback, useState } from 'react';
import { getAvatarSeed, pickColor } from '../lib/avatar';
import type { MeetChoices } from '../lib/devices';
import { apiFetch, apiPost, errorMessage } from '../lib/http';
import { useTranslations } from '../lib/i18n';
import type { RoomInfo, TokenResponse } from '../lib/types';
import EndedScreen, { type EndedVariant } from './EndedScreen';

// Компоненты LiveKit трогают navigator.mediaDevices при монтировании: только клиент.
const PreJoinScreen = dynamic(() => import('./PreJoinScreen'), { ssr: false });
const MeetingRoom = dynamic(() => import('./MeetingRoom'), { ssr: false });

type Stage =
  | { kind: 'prejoin' }
  | { kind: 'room'; session: TokenResponse; choices: MeetChoices }
  | { kind: 'ended'; variant: EndedVariant; detail?: string };

export default function MeetingClient({ initialRoom }: { initialRoom: RoomInfo }) {
  const t = useTranslations('PreJoin');
  const [room, setRoom] = useState<RoomInfo>(initialRoom);
  const [stage, setStage] = useState<Stage>({ kind: 'prejoin' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshRoom = useCallback(async () => {
    try {
      setRoom(await apiFetch<RoomInfo>(`/api/rooms/${room.room_id}`));
    } catch {
      // статус не критичен: без него покажем «пока никого нет»
    }
  }, [room.room_id]);

  const join = useCallback(
    async (choices: MeetChoices) => {
      setBusy(true);
      setError(null);
      try {
        const avatar = getAvatarSeed();
        const session = await apiPost<TokenResponse>(`/api/rooms/${room.room_id}/token`, {
          name: choices.username,
          avatar,
          color: pickColor(avatar, room.taken_colors),
        });
        setStage({ kind: 'room', session, choices });
      } catch (e) {
        setError(t('joinFailed', { reason: errorMessage(e) }));
      } finally {
        setBusy(false);
      }
    },
    [room.room_id, room.taken_colors, t],
  );

  const onDisconnected = useCallback((reason?: DisconnectReason) => {
    if (reason === DisconnectReason.ROOM_DELETED) {
      setStage({ kind: 'ended', variant: 'closed' });
      return;
    }
    if (
      reason !== undefined &&
      reason !== DisconnectReason.CLIENT_INITIATED &&
      reason !== DisconnectReason.PARTICIPANT_REMOVED
    ) {
      setStage({
        kind: 'ended',
        variant: 'error',
        detail: DisconnectReason[reason] ?? String(reason),
      });
      return;
    }
    setStage({ kind: 'ended', variant: 'left' });
  }, []);

  if (stage.kind === 'room') {
    return (
      <MeetingRoom
        room={room}
        session={stage.session}
        choices={stage.choices}
        onDisconnected={onDisconnected}
      />
    );
  }

  if (stage.kind === 'ended') {
    return (
      <EndedScreen
        variant={stage.variant}
        detail={stage.detail}
        onRejoin={() => {
          void refreshRoom();
          setStage({ kind: 'prejoin' });
        }}
      />
    );
  }

  return <PreJoinScreen room={room} busy={busy} error={error} onJoin={join} />;
}
