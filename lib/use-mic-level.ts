import {
  createAudioAnalyser,
  TrackEvent,
  type LocalAudioTrack,
  type RemoteAudioTrack,
} from 'livekit-client';
import { useEffect, useRef } from 'react';
import { MAX_DECIBELS, MIN_DECIBELS, smoothLevel, toLevel } from './mic-level';

/**
 * Пишет сглаженный уровень звука трека 0..1 в CSS-переменную --mic-level элемента
 * из возвращённого ref. Обновление на каждый кадр идёт мимо React: иначе плитки
 * и панель перерисовывались бы 60 раз в секунду. Без трека уровень 0.
 */
export function useMicLevel(track: LocalAudioTrack | RemoteAudioTrack | undefined) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) {
      return;
    }
    el.style.setProperty('--mic-level', '0');
    if (!track) {
      return;
    }

    let analyser: ReturnType<typeof createAudioAnalyser> | undefined;
    let frame = 0;
    let level = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const target = analyser ? toLevel(analyser.calculateVolume()) : 0;
      level = smoothLevel(level, target, now - last);
      last = now;
      el.style.setProperty('--mic-level', level.toFixed(3));
      frame = requestAnimationFrame(tick);
    };

    // Смена устройства перезапускает mediaStreamTrack, анализатор старого трека замолкает.
    const start = () => {
      void analyser?.cleanup();
      analyser = track.mediaStreamTrack
        ? createAudioAnalyser(track, {
            fftSize: 32,
            smoothingTimeConstant: 0,
            minDecibels: MIN_DECIBELS,
            maxDecibels: MAX_DECIBELS,
          })
        : undefined;
    };

    start();
    track.on(TrackEvent.Restarted, start);
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      track.off(TrackEvent.Restarted, start);
      void analyser?.cleanup();
    };
  }, [track]);

  return ref;
}
