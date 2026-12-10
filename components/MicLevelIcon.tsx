'use client';

import { MicrophoneIcon } from '@heroicons/react/24/solid';
import type { LocalAudioTrack, RemoteAudioTrack } from 'livekit-client';
import { useMicLevel } from '../lib/use-mic-level';

// Иконка микрофона, которая заливается зелёным снизу вверх по уровню звука трека.
// Цвет и высоту заливки задаёт .meet-mic-level в globals.css через --mic-level.
export default function MicLevelIcon({
  track,
  className,
}: {
  track: LocalAudioTrack | RemoteAudioTrack | undefined;
  className: string;
}) {
  const ref = useMicLevel(track);
  return (
    <span ref={ref} className="meet-mic-level" aria-hidden>
      <MicrophoneIcon className={className} />
      <MicrophoneIcon className={`meet-mic-level-fill ${className}`} />
    </span>
  );
}
