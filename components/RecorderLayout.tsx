'use client';

import {
  CarouselLayout,
  FocusLayout,
  FocusLayoutContainer,
  GridLayout,
  isTrackReference,
  ParticipantTile,
  RoomAudioRenderer,
  useTracks,
} from '@livekit/components-react';
import { RoomEvent, Track } from 'livekit-client';
import { isAgentParticipant } from '../lib/participants';
import TileContent from './TileContent';

// Картинка записи: те же плитки, что в звонке (MeetingLayout), без панели управления и чата.
// Участники без камеры стоят в сетке с аватаром и именем, демонстрация экрана уходит в фокус,
// остальные в ленту слева. Сам egress в комнате скрытый участник: его плитки нет; агента
// субтитров (lib/participants.ts) на записи тоже нет.
export default function RecorderLayout() {
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    // updateOnlyOn заменяет только дополнительные события: вход и выход участников, публикацию
    // и подписку дорожек useTracks слушает всегда (trackReferencesObservable в components-core),
    // поэтому экран, включённый уже во время записи, переводит раскладку в фокус.
    { updateOnlyOn: [RoomEvent.ActiveSpeakersChanged], onlySubscribed: false },
  ).filter((track) => !track.participant.isLocal && !isAgentParticipant(track.participant));

  const screenShare = tracks
    .filter(isTrackReference)
    .find(
      (track) =>
        track.publication.source === Track.Source.ScreenShare && track.publication.isSubscribed,
    );

  return (
    <div className="lk-video-conference">
      <div className="lk-video-conference-inner">
        {screenShare ? (
          <div className="lk-focus-layout-wrapper">
            <FocusLayoutContainer>
              <CarouselLayout
                tracks={tracks.filter((track) => track !== screenShare)}
                orientation="vertical"
              >
                <ParticipantTile>
                  <TileContent />
                </ParticipantTile>
              </CarouselLayout>
              {/* Колонка ручки ширины из звонка (app/globals.css): на записи она пустая. */}
              <div aria-hidden="true" />
              <FocusLayout trackRef={screenShare}>
                <TileContent />
              </FocusLayout>
            </FocusLayoutContainer>
          </div>
        ) : (
          <div className="lk-grid-layout-wrapper">
            <GridLayout tracks={tracks}>
              <ParticipantTile>
                <TileContent />
              </ParticipantTile>
            </GridLayout>
          </div>
        )}
      </div>
      <RoomAudioRenderer />
    </div>
  );
}
