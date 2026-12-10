'use client';

import { useRoomContext } from '@livekit/components-react';
import { ConnectionState, RoomEvent, type RemoteParticipant } from 'livekit-client';
import { useEffect, useRef } from 'react';
import { emitMascot } from '../lib/mascot-events';
import { isAgentParticipant } from '../lib/participants';
import { useRecording } from './Recording';

/**
 * События звонка для маскота: кто-то вышел, запись началась или кончилась. Вход сообщает
 * JoinSound: там уже отсеяны те, кто был в комнате до нас.
 */
export default function MascotBridge() {
  const room = useRoomContext();
  const { isRecording } = useRecording();
  const told = useRef(false);

  // Вошли в звонок, где уже пишут, — маскот тоже узнаёт об этом.
  useEffect(() => {
    if (isRecording !== told.current) {
      told.current = isRecording;
      emitMascot({ type: 'recording', on: isRecording });
    }
  }, [isRecording]);

  useEffect(() => {
    const onLeft = (participant: RemoteParticipant) => {
      // Свой выход тоже рассылает ParticipantDisconnected за всех: тогда комната уже не Connected.
      if (room.state === ConnectionState.Connected && !isAgentParticipant(participant)) {
        emitMascot({ type: 'leave' });
      }
    };
    room.on(RoomEvent.ParticipantDisconnected, onLeft);
    return () => {
      room.off(RoomEvent.ParticipantDisconnected, onLeft);
    };
  }, [room]);

  return null;
}
