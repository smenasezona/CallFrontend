import 'server-only';
import { callRecorderService, recordingEnabled } from './recording';
import type { CaptionsInfo, CaptionsStopResponse } from './types';

/**
 * Субтитры делает тот же call-recorder-service (CallManagerService, README «Живые субтитры»):
 * по start он диспатчит в комнату агента, тот слушает микрофоны и публикует текст text
 * stream-ами lk.transcription. Доступны, когда настроен сервис (CALL_RECORDER_*) и не выставлен
 * CALL_CAPTIONS_DISABLED: выключатель на случай, если воркер субтитров ещё не выкачен. Любое
 * непустое значение выключает; пустая строка (переменная без значения) это «включено», как и
 * её отсутствие: Helm подставляет "" для окружений, где кнопка нужна (captions.disabled).
 */
export function captionsEnabled(): boolean {
  return recordingEnabled() && !process.env.CALL_CAPTIONS_DISABLED;
}

export function startCaptions(roomId: string): Promise<CaptionsInfo> {
  return callRecorderService<CaptionsInfo>(`/rooms/${roomId}/captions/start`, {
    method: 'POST',
  });
}

export function stopCaptions(roomId: string): Promise<CaptionsStopResponse> {
  return callRecorderService<CaptionsStopResponse>(`/rooms/${roomId}/captions/stop`, {
    method: 'POST',
  });
}

export async function currentCaptions(roomId: string): Promise<CaptionsInfo | null> {
  const { captions } = await callRecorderService<{ captions: CaptionsInfo | null }>(
    `/rooms/${roomId}/captions`,
  );
  return captions;
}
