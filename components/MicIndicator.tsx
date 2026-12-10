'use client';

import { TrackMutedIndicator, useIsMuted, useParticipantTracks } from '@livekit/components-react';
import {
  Track,
  type LocalAudioTrack,
  type Participant,
  type RemoteAudioTrack,
} from 'livekit-client';
import MicLevelIcon from './MicLevelIcon';

// Микрофон в подписи плитки. Выключен — значок LiveKit со звёздочкой, включён —
// белая иконка, которая заливается зелёным по уровню звука (MicLevelIcon).
export default function MicIndicator({ participant }: { participant: Participant }) {
  // useParticipantTracks подписан на публикации: иконка оживёт, когда участник
  // включит микрофон впервые уже после входа.
  const [micRef] = useParticipantTracks([Track.Source.Microphone], participant.identity);
  const trackRef = micRef ?? { participant, source: Track.Source.Microphone };
  const muted = useIsMuted(trackRef);

  if (!micRef || muted) {
    return <TrackMutedIndicator trackRef={trackRef} show="muted" />;
  }

  return (
    <MicLevelIcon
      track={micRef.publication.track as LocalAudioTrack | RemoteAudioTrack | undefined}
      className="h-4 w-4 text-white"
    />
  );
}
