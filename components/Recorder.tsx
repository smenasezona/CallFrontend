'use client';

import { LiveKitRoom, useConnectionState } from '@livekit/components-react';
import { ConnectionState, type RoomOptions } from 'livekit-client';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from '../lib/i18n';
import { END_RECORDING, readyToStart, START_RECORDING } from '../lib/recorder';
import RecorderLayout from './RecorderLayout';

/**
 * adaptiveStream, как в звонке: каждое видео приходит в разрешении своей плитки. Запись это
 * окно 1280×720, крупнее плитки в файле видео всё равно не будет, а декодировать каждого
 * участника в полном разрешении стоило бы ядер egress, которых на узле записи впритык.
 */
const ROOM_OPTIONS: RoomOptions = { adaptiveStream: true };

/**
 * Сигналы egress. START_RECORDING один раз, когда комната подключена и плитки нарисованы;
 * END_RECORDING, когда соединение с комнатой кончилось после этого (комнату закрыли).
 */
function RecorderSignals() {
  const state = useConnectionState();
  const started = useRef(false);
  const ended = useRef(false);

  useEffect(() => {
    if (state === ConnectionState.Disconnected && started.current && !ended.current) {
      ended.current = true;
      console.log(END_RECORDING);
    }
    if (state !== ConnectionState.Connected || started.current) {
      return;
    }
    const connectedAt = Date.now();
    const timer = setInterval(() => {
      const videos = [...document.querySelectorAll('video')].map((video) => ({
        ready: video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA,
      }));
      if (readyToStart(Date.now() - connectedAt, videos)) {
        clearInterval(timer);
        started.current = true;
        console.log(START_RECORDING);
      }
    }, 100);
    return () => clearInterval(timer);
  }, [state]);

  return null;
}

export default function Recorder({ serverUrl, token }: { serverUrl: string; token: string }) {
  const t = useTranslations('Recorder');
  const [error, setError] = useState<string | null>(null);
  const connected = useRef(false);

  if (error) {
    return <div className="error">{t('error', { reason: error })}</div>;
  }

  return (
    <LiveKitRoom
      serverUrl={serverUrl}
      token={token}
      connect
      audio={false}
      video={false}
      options={ROOM_OPTIONS}
      onConnected={() => {
        connected.current = true;
      }}
      onError={(e) => {
        // После подключения ошибки не про вход: LiveKit переподключается сам, а конец
        // соединения отметит RecorderSignals.
        if (connected.current) {
          return;
        }
        // Войти не удалось: egress ждал бы START_RECORDING, пока запись не остановят.
        // END_RECORDING без старта завершает её сразу, с ошибкой «Start signal not received».
        console.log(END_RECORDING);
        setError(e.message);
      }}
      data-lk-theme="default"
      className="meet-recorder h-dvh bg-canvas"
    >
      <RecorderLayout />
      <RecorderSignals />
    </LiveKitRoom>
  );
}
