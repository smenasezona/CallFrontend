import { apiFetch } from './http';
import type { RecordingInfo, RecordingStopResponse } from './types';

// Запросы к своим роутам управления записью. Участник подтверждает себя токеном LiveKit
// (см. lib/session-token.ts), поэтому запросы идут с Authorization: Bearer. Состояние записи
// приложение берёт от LiveKit (useIsRecording), поэтому GET здесь не нужен.

function withSession(token: string, init: RequestInit = {}): RequestInit {
  return {
    ...init,
    headers: { ...(init.headers ?? {}), authorization: `Bearer ${token}` },
  };
}

export function requestRecordingStart(roomId: string, token: string): Promise<RecordingInfo> {
  return apiFetch<RecordingInfo>(
    `/api/rooms/${roomId}/recording`,
    withSession(token, { method: 'POST' }),
  );
}

export function requestRecordingStop(
  roomId: string,
  token: string,
): Promise<RecordingStopResponse> {
  return apiFetch<RecordingStopResponse>(
    `/api/rooms/${roomId}/recording`,
    withSession(token, { method: 'DELETE' }),
  );
}
