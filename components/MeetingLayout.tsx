'use client';

import {
  CarouselLayout,
  ConnectionStateToast,
  FocusLayout,
  FocusLayoutContainer,
  GridLayout,
  isTrackReference,
  LayoutContextProvider,
  ParticipantTile,
  RoomAudioRenderer,
  useCreateLayoutContext,
  usePinnedTracks,
  useTracks,
  type TrackReferenceOrPlaceholder,
  type WidgetState,
} from '@livekit/components-react';
import { RoomEvent, Track } from 'livekit-client';
import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { loadCarouselShare, saveCarouselShare } from '../lib/carousel-width';
import { isAgentParticipant } from '../lib/participants';
import { useMediaQuery } from '../lib/use-media-query';
import { useCaptions } from './Captions';
import CaptionsOverlay from './CaptionsOverlay';
import CarouselResizer from './CarouselResizer';
import ChatPanel from './ChatPanel';
import Controls from './Controls';
import JoinSound from './JoinSound';
import MascotBridge from './MascotBridge';
import TileContent from './TileContent';
import TranscriptPanel from './TranscriptPanel';

// Повторяет prefab VideoConference из @livekit/components-react, но с нашей
// панелью управления и чатом на русском: у готового компонента подписи не
// локализуются.

// До этой ширины LiveKit кладёт список участников под фокус горизонтальной лентой
// (@media (max-width: 600px) у .lk-focus-layout), ручка ширины там не нужна.
const NARROW = '(max-width: 600px)';

function sameTrack(a: TrackReferenceOrPlaceholder, b?: TrackReferenceOrPlaceholder): boolean {
  if (!b) {
    return false;
  }
  if (isTrackReference(a) && isTrackReference(b)) {
    return a.publication.trackSid === b.publication.trackSid;
  }
  return a.participant.identity === b.participant.identity && a.source === b.source;
}

export default function MeetingLayout() {
  const [widget, setWidget] = useState<WidgetState>({
    showChat: false,
    unreadMessages: 0,
    showSettings: false,
  });
  const lastAutoFocused = useRef<TrackReferenceOrPlaceholder | null>(null);
  const narrow = useMediaQuery(NARROW);

  // Ширина списка участников в фокус-раскладке: доля ширины раскладки, тянется ручкой
  // (CarouselResizer) и запоминается в localStorage.
  const [carouselShare, setCarouselShare] = useState(loadCarouselShare);
  const onCarouselResize = useCallback((share: number, commit: boolean) => {
    setCarouselShare(share);
    if (commit) {
      saveCarouselShare(share);
    }
  }, []);

  // Агент субтитров в комнате обычный участник, но плитки у него нет (lib/participants.ts).
  const tracks = useTracks(
    [
      { source: Track.Source.Camera, withPlaceholder: true },
      { source: Track.Source.ScreenShare, withPlaceholder: false },
    ],
    { updateOnlyOn: [RoomEvent.ActiveSpeakersChanged], onlySubscribed: false },
  ).filter((track) => !isAgentParticipant(track.participant));

  // Чат и транскрипт делят правую колонку: открытие чата закрывает транскрипт, кнопка
  // транскрипта прячет чат сама (components/CaptionsButton.tsx).
  const { panelOpen: showTranscript, setPanelOpen: setShowTranscript } = useCaptions();
  useEffect(() => {
    if (widget.showChat) {
      setShowTranscript(false);
    }
  }, [widget.showChat, setShowTranscript]);

  const layoutContext = useCreateLayoutContext();
  const screenShares = tracks
    .filter(isTrackReference)
    .filter((t) => t.publication.source === Track.Source.ScreenShare);
  const focusTrack = usePinnedTracks(layoutContext)?.[0];
  const carouselTracks = tracks.filter((t) => !sameTrack(t, focusTrack));

  // Демонстрация экрана автоматически уходит в фокус и снимается, когда закончилась.
  const screenShareKey = screenShares
    .map((t) => `${t.publication.trackSid}_${t.publication.isSubscribed}`)
    .join();
  useEffect(() => {
    if (screenShares.some((t) => t.publication.isSubscribed) && lastAutoFocused.current === null) {
      layoutContext.pin.dispatch?.({ msg: 'set_pin', trackReference: screenShares[0] });
      lastAutoFocused.current = screenShares[0];
    } else if (
      lastAutoFocused.current &&
      !screenShares.some(
        (t) =>
          isTrackReference(lastAutoFocused.current!) &&
          t.publication.trackSid === lastAutoFocused.current!.publication.trackSid,
      )
    ) {
      layoutContext.pin.dispatch?.({ msg: 'clear_pin' });
      lastAutoFocused.current = null;
    }
    if (focusTrack && !isTrackReference(focusTrack)) {
      const updated = tracks.find(
        (t) =>
          t.participant.identity === focusTrack.participant.identity &&
          t.source === focusTrack.source,
      );
      if (updated && updated !== focusTrack && isTrackReference(updated)) {
        layoutContext.pin.dispatch?.({ msg: 'set_pin', trackReference: updated });
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenShareKey, focusTrack?.publication?.trackSid, tracks]);

  return (
    <div className="lk-video-conference">
      <LayoutContextProvider value={layoutContext} onWidgetChange={setWidget}>
        <div className="lk-video-conference-inner relative">
          {!focusTrack ? (
            <div className="lk-grid-layout-wrapper">
              <GridLayout tracks={tracks}>
                <ParticipantTile>
                  <TileContent />
                </ParticipantTile>
              </GridLayout>
            </div>
          ) : (
            <div className="lk-focus-layout-wrapper">
              <FocusLayoutContainer
                style={{ '--meet-carousel-width': `${carouselShare * 100}%` } as CSSProperties}
              >
                {/* Ориентацию задаём сами: LiveKit угадывает её по пропорциям, и широкий
                    список на низком окне становился бы горизонтальной лентой. */}
                <CarouselLayout
                  tracks={carouselTracks}
                  orientation={narrow ? 'horizontal' : 'vertical'}
                >
                  <ParticipantTile>
                    <TileContent />
                  </ParticipantTile>
                </CarouselLayout>
                {narrow ? null : (
                  <CarouselResizer share={carouselShare} onChange={onCarouselResize} />
                )}
                <FocusLayout trackRef={focusTrack}>
                  <TileContent />
                </FocusLayout>
              </FocusLayoutContainer>
            </div>
          )}
          <CaptionsOverlay />
          <Controls />
        </div>
        <ChatPanel hidden={!widget.showChat} />
        <TranscriptPanel hidden={!showTranscript} />
      </LayoutContextProvider>
      <RoomAudioRenderer />
      <JoinSound />
      <MascotBridge />
      <ConnectionStateToast />
    </div>
  );
}
