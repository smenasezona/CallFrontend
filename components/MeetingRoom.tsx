'use client';

import { LiveKitRoom } from '@livekit/components-react';
import type { DisconnectReason, RoomOptions } from 'livekit-client';
import { useMemo, useState } from 'react';
import type { MeetChoices } from '../lib/devices';
import type { RoomInfo, TokenResponse } from '../lib/types';
import { OwnAvatarColor } from './Avatar';
import { CaptionsError, CaptionsProvider } from './Captions';
import MeetingLayout from './MeetingLayout';
import { ReactionsOverlay, ReactionsProvider } from './Reactions';
import { RecordingError, RecordingProvider } from './Recording';
import TopBar from './TopBar';

export default function MeetingRoom({
  room,
  session,
  choices,
  onDisconnected,
}: {
  room: RoomInfo;
  session: TokenResponse;
  choices: MeetChoices;
  onDisconnected: (reason?: DisconnectReason) => void;
}) {
  const [error, setError] = useState<string | null>(null);

  const options = useMemo<RoomOptions>(
    () => ({
      adaptiveStream: true,
      dynacast: true,
      videoCaptureDefaults: choices.videoDeviceId ? { deviceId: choices.videoDeviceId } : undefined,
      audioCaptureDefaults: choices.audioDeviceId ? { deviceId: choices.audioDeviceId } : undefined,
      audioOutput: choices.audioOutputDeviceId
        ? { deviceId: choices.audioOutputDeviceId }
        : undefined,
    }),
    [choices.audioDeviceId, choices.videoDeviceId, choices.audioOutputDeviceId],
  );

  return (
    <OwnAvatarColor.Provider value={session.color}>
      <LiveKitRoom
        serverUrl={session.url}
        token={session.token}
        connect
        video={choices.videoEnabled}
        audio={choices.audioEnabled}
        options={options}
        onDisconnected={onDisconnected}
        onError={(e) => setError(e.message)}
        data-lk-theme="default"
        className="flex h-dvh flex-col bg-canvas"
      >
        <ReactionsProvider selfName={session.name}>
          <RecordingProvider room={room} session={session}>
            <CaptionsProvider room={room} session={session}>
              <TopBar room={room} />
              {error ? (
                <div className="border-b border-line px-4 py-2 text-[13px] text-danger">
                  {error}
                </div>
              ) : null}
              <RecordingError />
              <CaptionsError />
              <div className="relative min-h-0 flex-1">
                <MeetingLayout />
                <ReactionsOverlay />
              </div>
            </CaptionsProvider>
          </RecordingProvider>
        </ReactionsProvider>
      </LiveKitRoom>
    </OwnAvatarColor.Provider>
  );
}
