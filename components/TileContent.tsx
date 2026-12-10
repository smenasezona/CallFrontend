'use client';

import {
  AudioTrack,
  ConnectionQualityIndicator,
  isTrackReference,
  ParticipantName,
  useMaybeTrackRefContext,
  useParticipantAttributes,
  VideoTrack,
} from '@livekit/components-react';
import { Track, type Participant } from 'livekit-client';
import { useContext } from 'react';
import { colorOf } from '../lib/avatar';
import { useTranslations } from '../lib/i18n';
import Avatar, { OwnAvatarColor } from './Avatar';
import MicIndicator from './MicIndicator';

// Свой цвет берём из ответа на токен (OwnAvatarColor), у остальных он приходит
// в атрибутах вместе с участником.
function ParticipantAvatar({ participant }: { participant: Participant }) {
  const own = useContext(OwnAvatarColor);
  const { attributes } = useParticipantAttributes({ participant });
  const color =
    participant.isLocal && own !== null ? own : colorOf(attributes, participant.identity);
  return <Avatar color={color} />;
}

// Начинка ParticipantTile с подписями из словаря (lib/i18n). Повторяет содержимое плитки
// по умолчанию из @livekit/components-react, у которой "'s screen" не локализуется.
export default function TileContent() {
  const t = useTranslations('Layout');
  const trackRef = useMaybeTrackRefContext();
  if (!trackRef) {
    return null;
  }

  const isScreen = trackRef.source === Track.Source.ScreenShare;
  const hasVideo =
    isTrackReference(trackRef) &&
    (trackRef.publication?.kind === 'video' || trackRef.source === Track.Source.Camera || isScreen);

  return (
    <>
      {hasVideo ? (
        <VideoTrack trackRef={trackRef} />
      ) : isTrackReference(trackRef) ? (
        <AudioTrack trackRef={trackRef} />
      ) : null}
      <div className="lk-participant-placeholder">
        <ParticipantAvatar participant={trackRef.participant} />
      </div>
      <div className="lk-participant-metadata">
        <div className="lk-participant-metadata-item">
          {isScreen ? (
            <>
              <span className="text-white/80">{t('screenShare')}</span>
              <ParticipantName />
            </>
          ) : (
            <>
              <MicIndicator participant={trackRef.participant} />
              <ParticipantName />
            </>
          )}
        </div>
        <ConnectionQualityIndicator className="lk-participant-metadata-item" />
      </div>
    </>
  );
}
