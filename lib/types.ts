export interface RoomInfo {
  room_id: string;
  link: string;
  participants_online: number;
  /** Цвета аватаров, занятые участниками в комнате (номера в PALETTE, lib/avatar.ts) */
  taken_colors: number[];
  /** Настроен ли сервис записи (CALL_RECORDER_*): без него кнопки записи в комнате нет */
  recording_enabled: boolean;
  /** Доступны ли субтитры: тот же сервис, но их можно выключить CALL_CAPTIONS_DISABLED */
  captions_enabled: boolean;
}

export interface TokenResponse {
  url: string;
  token: string;
  identity: string;
  name: string;
  room_id: string;
  /** Цвет аватара, уникальный в комнате */
  color: number;
}

export interface CreateRoomResponse {
  room_id: string;
  link: string;
}

export interface ReactionMessage {
  emoji: string;
}

/** Запись комнаты, как её отдаёт call-recorder-service (CallRecorderService, README.md). */
export interface RecordingInfo {
  /** egress_id LiveKit; имя файла в file.key */
  recording_id: string;
  room_id: string;
  status: 'starting' | 'active' | 'stopping' | 'complete' | 'failed';
  started_at: string | null;
  ended_at: string | null;
  stop_reason: 'api' | 'room_finished' | 'limit' | null;
  file: {
    bucket: string;
    key: string;
    size_bytes: number | null;
    duration_ms: number | null;
  } | null;
  error: string | null;
}

export interface RecordingStatusResponse {
  enabled: boolean;
  recording: RecordingInfo | null;
}

export interface RecordingStopResponse {
  stopped: boolean;
  recording: RecordingInfo | null;
}

/** Субтитры комнаты, как их отдаёт call-recorder-service: диспатч агента в LiveKit. */
export interface CaptionsInfo {
  dispatch_id: string;
  room_id: string;
  agent_name: string;
  /** JSON с настройками на эту комнату, как его получил агент; пустая строка = умолчания */
  metadata: string;
  jobs: { id: string; status: 'pending' | 'running' | 'success' | 'failed' | string }[];
  created_at: string | null;
}

export interface CaptionsStatusResponse {
  enabled: boolean;
  captions: CaptionsInfo | null;
}

export interface CaptionsStopResponse {
  stopped: boolean;
  captions: CaptionsInfo | null;
}
