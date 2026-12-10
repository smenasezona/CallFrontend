import { apiFetch } from './http';
import type { CaptionsInfo, CaptionsStopResponse } from './types';

// Запросы к своим роутам управления субтитрами, как у записи (lib/recording-client.ts):
// участник подтверждает себя токеном LiveKit в Authorization: Bearer. Включены ли субтитры,
// приложение видит по участнику-агенту в комнате (lib/captions-agent.ts), GET не нужен.

function withSession(token: string, init: RequestInit = {}): RequestInit {
  // Через Headers, потому что init.headers бывает объектом, массивом пар или экземпляром
  // Headers, а спред объектом экземпляр потерял бы. Наружу всё равно простой объект, как
  // ждут apiFetch и тесты.
  return {
    ...init,
    headers: {
      ...Object.fromEntries(new Headers(init.headers)),
      authorization: `Bearer ${token}`,
    },
  };
}

export function requestCaptionsStart(roomId: string, token: string): Promise<CaptionsInfo> {
  return apiFetch<CaptionsInfo>(
    `/api/rooms/${roomId}/captions`,
    withSession(token, { method: 'POST' }),
  );
}

export function requestCaptionsStop(roomId: string, token: string): Promise<CaptionsStopResponse> {
  return apiFetch<CaptionsStopResponse>(
    `/api/rooms/${roomId}/captions`,
    withSession(token, { method: 'DELETE' }),
  );
}
