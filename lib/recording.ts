import 'server-only';
import { errorMessage } from './http';
import type { RecordingInfo, RecordingStopResponse } from './types';

const TIMEOUT_MS = 10_000;

/**
 * Запись доступна, когда настроен call-recorder-service (репозиторий CallManagerService, до
 * 2026-12-07 CallRecorderService): адрес внутри кластера и Basic auth. Без любой из трёх
 * переменных кнопки записи нет. Субтитры ходят в тот же сервис (lib/captions.ts).
 */
export function recordingEnabled(): boolean {
  return Boolean(
    process.env.CALL_RECORDER_URL &&
    process.env.CALL_RECORDER_LOGIN &&
    process.env.CALL_RECORDER_PASSWORD,
  );
}

/** Ответ call-recorder-service со статусом, чтобы роут перевёл его в сообщение для человека. */
export class CallRecorderServiceError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

/** Запрос к call-recorder-service с Basic auth; ошибки HTTP и сети в CallRecorderServiceError. */
export async function callRecorderService<T>(path: string, init: RequestInit = {}): Promise<T> {
  const base = process.env.CALL_RECORDER_URL!.replace(/\/+$/, '');
  const auth = Buffer.from(
    `${process.env.CALL_RECORDER_LOGIN}:${process.env.CALL_RECORDER_PASSWORD}`,
  ).toString('base64');
  let res: Response;
  try {
    res = await fetch(`${base}${path}`, {
      ...init,
      cache: 'no-store',
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: {
        authorization: `Basic ${auth}`,
        // content-type описывает тело запроса: ставим только там, где оно есть.
        ...(init.body !== undefined ? { 'content-type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
    });
  } catch (e) {
    console.error(`call-recorder-service ${path} failed: ${errorMessage(e)}`);
    throw new CallRecorderServiceError(502, 'call-recorder-service unavailable');
  }
  // null это валидный JSON: без проверки body.message упал бы с TypeError.
  const body = (await res.json().catch(() => null)) as { message?: unknown } | null;
  if (!res.ok) {
    throw new CallRecorderServiceError(
      res.status,
      typeof body?.message === 'string' ? body.message : `HTTP ${res.status}`,
    );
  }
  if (body === null || typeof body !== 'object') {
    throw new CallRecorderServiceError(502, 'call-recorder-service returned no JSON body');
  }
  return body as T;
}

export function startRecording(
  roomId: string,
  requestedBy: { identity: string; name: string },
): Promise<RecordingInfo> {
  return callRecorderService<RecordingInfo>(`/rooms/${roomId}/recording/start`, {
    method: 'POST',
    body: JSON.stringify({ requested_by: requestedBy }),
  });
}

export function stopRecording(roomId: string): Promise<RecordingStopResponse> {
  return callRecorderService<RecordingStopResponse>(`/rooms/${roomId}/recording/stop`, {
    method: 'POST',
  });
}

export async function currentRecording(roomId: string): Promise<RecordingInfo | null> {
  const { recording } = await callRecorderService<{ recording: RecordingInfo | null }>(
    `/rooms/${roomId}/recording`,
  );
  return recording;
}
