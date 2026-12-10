'use client';

import { useParticipants, useRoomContext } from '@livekit/components-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type Dispatch,
  type SetStateAction,
} from 'react';
import {
  bestCaptionsState,
  captionsState,
  isCaptionsAgent,
  type CaptionsState,
} from '../lib/captions-agent';
import { requestCaptionsStart, requestCaptionsStop } from '../lib/captions-client';
import { errorMessage } from '../lib/http';
import { useTranslations } from '../lib/i18n';
import {
  applyTranscriptUpdate,
  TRANSCRIPTION_TOPIC,
  type TranscriptSegment,
} from '../lib/transcript';
import type { RoomInfo, TokenResponse } from '../lib/types';
import CaptionsIcon from './CaptionsIcon';
import type { Room } from 'livekit-client';

// Сколько ждать, пока агент субтитров войдёт в комнату (или выйдет) после ответа сервиса.
// Обычно это секунда-две: воркер держит прогретый процесс под задание.
const CONFIRM_MS = 15_000;
const ERROR_MS = 6_000;
// Показывать ли реплики поверх видео: выбор свой у каждого участника, в localStorage.
const OVERLAY_KEY = 'meet-captions-overlay';
// Сколько имён говорящих помнить для ушедших: больше людей в комнате не бывает (лимит 100).
const MAX_NAMES = 200;

type Pending = 'start' | 'stop' | null;

interface CaptionsApi {
  /** Настроен ли сервис субтитров: без него кнопок нет, но чужие субтитры всё равно видны. */
  enabled: boolean;
  /** Идут ли субтитры: в комнате есть агент субтитров (lib/captions-agent.ts), одинаково у всех. */
  active: boolean;
  /** Здоровье распознавания из атрибута агента: error значит, что сервер STT не отвечает. */
  state: CaptionsState;
  /** Запрос отправлен, ждём, когда агент войдёт или выйдет. */
  pending: Pending;
  error: string | null;
  toggle: () => Promise<void>;
  panelOpen: boolean;
  setPanelOpen: Dispatch<SetStateAction<boolean>>;
  overlayVisible: boolean;
  setOverlayVisible: (visible: boolean) => void;
}

/**
 * Сам транскрипт живёт в отдельном контексте: реплики обновляются несколько раз в секунду,
 * и перерисовываться на это должны только оверлей и панель, а не кнопки и шапка.
 */
interface TranscriptApi {
  /** Реплики, полученные с момента входа: истории до входа у LiveKit нет. */
  segments: TranscriptSegment[];
  selfIdentity: string;
  /** Здесь, а не в CaptionsApi: оверлею не нужны перерисовки от pending/error/panelOpen. */
  overlayVisible: boolean;
}

const CaptionsContext = createContext<CaptionsApi | null>(null);
const TranscriptContext = createContext<TranscriptApi | null>(null);

function loadOverlayVisible(): boolean {
  try {
    return window.localStorage.getItem(OVERLAY_KEY) !== 'off';
  } catch {
    return true;
  }
}

/**
 * Состояние субтитров комнаты. Источник правды про «включены ли» это LiveKit: агент субтитров
 * входит в комнату обычным участником с kind AGENT, его видят все. Кнопка только просит
 * call-recorder-service диспатчить или снять агента и ждёт, когда тот появится или уйдёт.
 * Текст приходит text stream-ами lk.transcription от имени говорящего (lib/transcript.ts).
 */
export function CaptionsProvider({
  room,
  session,
  children,
}: {
  room: RoomInfo;
  session: TokenResponse;
  children: ReactNode;
}) {
  const livekitRoom = useRoomContext();
  const t = useTranslations('Captions');
  const common = useTranslations('Common');
  // useParticipants перерисовывает и по смене атрибутов, так что state здесь живой.
  const participants = useParticipants();
  // Только наш агент субтитров, по атрибуту; другие агенты LiveKit (kind AGENT без атрибута,
  // их прячет isAgentParticipant) на «субтитры включены» не влияют.
  // Агентов может быть два на секунды перезапуска воркера: берём лучшее состояние.
  const agents = participants.filter((p) => isCaptionsAgent(p.attributes));
  const active = agents.length > 0;
  const state = bestCaptionsState(agents.map((p) => captionsState(p.attributes)));
  const [pending, setPending] = useState<Pending>(null);
  const [error, setError] = useState<string | null>(null);
  const [segments, setSegments] = useState<TranscriptSegment[]>([]);
  const [panelOpen, setPanelOpen] = useState(false);
  const [overlayVisible, setOverlayVisibleState] = useState(loadOverlayVisible);
  const confirmTimer = useRef<number | undefined>(undefined);
  const errorTimer = useRef<number | undefined>(undefined);
  // Актуальное active для кода после await: замыкание toggle видит значение на момент клика.
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);
  // Имена говорящих: вышедшего участника в комнате уже не найти, а его реплики остаются.
  const names = useRef(new Map<string, string>());

  useEffect(
    () => () => {
      window.clearTimeout(confirmTimer.current);
      window.clearTimeout(errorTimer.current);
    },
    [],
  );

  // Текст от агента. Обработчик на тему один на комнату, поэтому он здесь, а не в панели.
  useEffect(() => {
    const handler: Parameters<Room['registerTextStreamHandler']>[1] = async (reader, info) => {
      let text: string;
      try {
        text = await reader.readAll();
      } catch (e) {
        console.warn('captions stream failed', e);
        return;
      }
      const participant =
        info.identity === livekitRoom.localParticipant.identity
          ? livekitRoom.localParticipant
          : livekitRoom.remoteParticipants.get(info.identity);
      // Имя из комнаты, иначе из кэша (ушедший участник), иначе заглушка. В кэш попадает
      // только имя из комнаты: заглушка от stream-а, пришедшего раньше участника, не должна
      // прилипнуть к его следующим репликам. Пустое имя (LiveKit допускает, наша форма входа
      // нет) считается отсутствующим и тоже не кэшируется.
      const live = participant?.name;
      const cached = names.current.get(info.identity);
      const name = live || cached || common('participant');
      if (live) {
        // delete + set двигает запись в конец: знакомый identity размер не растёт, новый
        // растит на одну, и тогда вытесняется первый ключ Map, он же самый давний.
        names.current.delete(info.identity);
        names.current.set(info.identity, live);
        if (names.current.size > MAX_NAMES) {
          const oldest = names.current.keys().next(); // самый давний
          if (!oldest.done) {
            names.current.delete(oldest.value);
          }
        }
      }
      const update = {
        // info это только {identity} говорящего; атрибуты stream-а (segment_id, final) лежат
        // в reader.info, это другой объект.
        attributes: reader.info.attributes ?? {},
        identity: info.identity,
        name,
        text,
        now: Date.now(),
      };
      setSegments((prev) => applyTranscriptUpdate(prev, update));
    };
    try {
      livekitRoom.registerTextStreamHandler(TRANSCRIPTION_TOPIC, handler);
    } catch (e) {
      // Обработчик на эту тему уже есть: второй провайдер в дереве, чего быть не должно.
      console.warn('captions handler not registered', e);
      return;
    }
    return () => livekitRoom.unregisterTextStreamHandler(TRANSCRIPTION_TOPIC);
  }, [livekitRoom, common]);

  const showError = useCallback((message: string) => {
    setError(message);
    window.clearTimeout(errorTimer.current);
    errorTimer.current = window.setTimeout(() => setError(null), ERROR_MS);
  }, []);

  // Агент вошёл или вышел: ожидание снято. Если ожидания уже нет (оно кончилось по таймеру
  // с ошибкой), то старое «не включились» или «всё ещё идут» потеряло смысл: кто-то другой
  // включил, или агент ушёл сам, и бейдж с этой ошибкой рядом не показываем.
  const seenActive = useRef(active); // active на прошлом срабатывании: ловим именно смену агента
  useEffect(() => {
    if ((pending === 'start' && active) || (pending === 'stop' && !active)) {
      window.clearTimeout(confirmTimer.current);
      setPending(null);
    }
    if (seenActive.current !== active) {
      seenActive.current = active;
      if (!pending) {
        window.clearTimeout(errorTimer.current);
        setError(null);
      }
    }
  }, [pending, active]);

  const toggle = useCallback(async () => {
    if (pending) {
      return;
    }
    const action: Pending = active ? 'stop' : 'start';
    setPending(action);
    setError(null);
    try {
      if (action === 'start') {
        await requestCaptionsStart(room.room_id, session.token);
      } else {
        await requestCaptionsStop(room.room_id, session.token);
      }
      window.clearTimeout(confirmTimer.current);
      const confirmed = action === 'start' ? activeRef.current : !activeRef.current;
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
  }, [pending, active, room.room_id, session.token, showError, t]);

  const setOverlayVisible = useCallback((visible: boolean) => {
    setOverlayVisibleState(visible);
    try {
      window.localStorage.setItem(OVERLAY_KEY, visible ? 'on' : 'off');
    } catch {
      // приватный режим без хранилища: выбор живёт до перезагрузки
    }
  }, []);

  const api = useMemo<CaptionsApi>(
    () => ({
      enabled: room.captions_enabled,
      active,
      state,
      pending,
      error,
      toggle,
      panelOpen,
      setPanelOpen,
      overlayVisible,
      setOverlayVisible,
    }),
    [
      room.captions_enabled,
      active,
      state,
      pending,
      error,
      toggle,
      panelOpen,
      setPanelOpen,
      overlayVisible,
      setOverlayVisible,
    ],
  );
  const transcript = useMemo<TranscriptApi>(
    () => ({ segments, selfIdentity: session.identity, overlayVisible }),
    [segments, session.identity, overlayVisible],
  );

  return (
    <CaptionsContext.Provider value={api}>
      <TranscriptContext.Provider value={transcript}>{children}</TranscriptContext.Provider>
    </CaptionsContext.Provider>
  );
}

export function useCaptions(): CaptionsApi {
  const api = useContext(CaptionsContext);
  if (!api) {
    throw new Error('useCaptions outside of CaptionsProvider');
  }
  return api;
}

export function useTranscript(): TranscriptApi {
  const api = useContext(TranscriptContext);
  if (!api) {
    throw new Error('useTranscript outside of CaptionsProvider');
  }
  return api;
}

/**
 * Подпись в шапке, пока идут субтитры: речь распознаётся, видят все участники. Если агент в
 * комнате, а сервер распознавания не отвечает, подпись об этом говорит, а не делает вид, что
 * всё идёт: воркер переподключается сам, выключать и включать не нужно.
 */
export function CaptionsBadge() {
  const { active, state } = useCaptions();
  const t = useTranslations('Captions');
  if (!active) {
    return null;
  }
  const broken = state === 'error';
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 text-[13px] font-medium ${broken ? 'text-danger' : 'text-action'}`}
      role="status"
      title={broken ? t('brokenHint') : undefined}
    >
      <CaptionsIcon className="h-4 w-4" />
      {broken ? t('badgeBroken') : t('badge')}
    </span>
  );
}

/** Строка ошибки субтитров под шапкой: исчезает сама через несколько секунд. */
export function CaptionsError() {
  const { error } = useCaptions();
  if (!error) {
    return null;
  }
  return (
    <div className="border-b border-line px-4 py-2 text-[13px] text-danger" role="alert">
      {error}
    </div>
  );
}
