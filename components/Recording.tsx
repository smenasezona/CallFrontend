'use client';

import { useIsRecording } from '@livekit/components-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { errorMessage } from '../lib/http';
import { useTranslations } from '../lib/i18n';
import { requestRecordingStart, requestRecordingStop } from '../lib/recording-client';
import type { RoomInfo, TokenResponse } from '../lib/types';

// Сколько ждать, пока LiveKit подтвердит смену состояния записи после ответа call-recorder-service.
// Egress подключается к комнате как участник, обычно это 2-5 секунд.
const CONFIRM_MS = 20_000;
const ERROR_MS = 6_000;

type Pending = 'start' | 'stop' | null;

interface RecordingApi {
  /** Настроен ли сервис записи: без него кнопки нет, но индикатор чужой записи всё равно виден. */
  enabled: boolean;
  /** Идёт ли запись комнаты по данным LiveKit (room.isRecording), одинаково у всех участников. */
  isRecording: boolean;
  /** Запрос отправлен, ждём подтверждения от LiveKit. */
  pending: Pending;
  error: string | null;
  toggle: () => void;
}

const RecordingContext = createContext<RecordingApi | null>(null);

/**
 * Состояние записи комнаты. Источник правды про «идёт ли запись» это LiveKit: он включает
 * room.isRecording, пока у комнаты есть активный egress, и рассылает это всем. Кнопка только
 * просит call-recorder-service начать или остановить и ждёт, когда LiveKit это подтвердит.
 */
export function RecordingProvider({
  room,
  session,
  children,
}: {
  room: RoomInfo;
  session: TokenResponse;
  children: ReactNode;
}) {
  const isRecording = useIsRecording();
  const t = useTranslations('Recording');
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const confirmTimer = useRef<number | undefined>(undefined);
  const errorTimer = useRef<number | undefined>(undefined);
  // Актуальное isRecording для кода после await: замыкание toggle видит значение на момент клика.
  const isRecordingRef = useRef(isRecording);
  useEffect(() => {
    isRecordingRef.current = isRecording;
  }, [isRecording]);

  useEffect(
    () => () => {
      window.clearTimeout(confirmTimer.current);
      window.clearTimeout(errorTimer.current);
    },
    [],
  );

  const showError = useCallback((message: string) => {
    setError(message);
    window.clearTimeout(errorTimer.current);
    errorTimer.current = window.setTimeout(() => setError(null), ERROR_MS);
  }, []);

  // LiveKit подтвердил: ожидание снято.
  useEffect(() => {
    if ((pending === 'start' && isRecording) || (pending === 'stop' && !isRecording)) {
      window.clearTimeout(confirmTimer.current);
      setPending(null);
    }
  }, [pending, isRecording]);

  const toggle = useCallback(async () => {
    if (pending) {
      return;
    }
    const action: Pending = isRecording ? 'stop' : 'start';
    setPending(action);
    setError(null);
    try {
      if (action === 'start') {
        await requestRecordingStart(room.room_id, session.token);
      } else {
        await requestRecordingStop(room.room_id, session.token);
      }
      // Ответ есть, осталось дождаться room.isRecording от LiveKit. Если LiveKit успел
      // раньше ответа сервиса, эффект выше уже снял ожидание, и таймер ставить нельзя:
      // через 20 секунд он показал бы ошибку при идущей записи.
      window.clearTimeout(confirmTimer.current);
      const confirmed = action === 'start' ? isRecordingRef.current : !isRecordingRef.current;
      if (confirmed) {
        return;
      }
      confirmTimer.current = window.setTimeout(() => {
        setPending(null);
        showError(action === 'start' ? t('startFailed') : t('stopFailed'));
      }, CONFIRM_MS);
    } catch (e) {
      setPending(null);
      showError(errorMessage(e));
    }
  }, [pending, isRecording, room.room_id, session.token, showError, t]);

  const api = useMemo<RecordingApi>(
    () => ({
      enabled: room.recording_enabled,
      isRecording,
      pending,
      error,
      toggle: () => void toggle(),
    }),
    [room.recording_enabled, isRecording, pending, error, toggle],
  );

  return <RecordingContext.Provider value={api}>{children}</RecordingContext.Provider>;
}

export function useRecording(): RecordingApi {
  const api = useContext(RecordingContext);
  if (!api) {
    throw new Error('useRecording outside of RecordingProvider');
  }
  return api;
}

/** Красная точка и подпись в шапке, пока идёт запись: видят все участники. */
export function RecordingBadge() {
  const { isRecording } = useRecording();
  const t = useTranslations('Recording');
  if (!isRecording) {
    return null;
  }
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium text-danger"
      role="status"
    >
      <span aria-hidden className="h-2 w-2 rounded-full bg-danger" />
      {t('badge')}
    </span>
  );
}

/** Строка ошибки записи под шапкой: исчезает сама через несколько секунд. */
export function RecordingError() {
  const { error } = useRecording();
  if (!error) {
    return null;
  }
  return (
    <div className="border-b border-line px-4 py-2 text-[13px] text-danger" role="alert">
      {error}
    </div>
  );
}
