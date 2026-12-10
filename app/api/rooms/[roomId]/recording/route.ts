import { errorMessage } from '../../../../../lib/http';
import { getTranslations } from '../../../../../lib/i18n';
import {
  currentRecording,
  recordingEnabled,
  CallRecorderServiceError,
  startRecording,
  stopRecording,
} from '../../../../../lib/recording';
import { isRoomId } from '../../../../../lib/room-id';
import { verifySession } from '../../../../../lib/session-token';
import type { RecordingStatusResponse } from '../../../../../lib/types';

// Управление записью комнаты: GET состояние, POST начать, DELETE остановить. Делает это
// call-recorder-service (CallRecorderService), приложение только проверяет, что просит участник комнаты
// (токен LiveKit в Authorization: Bearer), и переводит ответы на русский.

type Params = { params: Promise<{ roomId: string }> };
type Operation = 'status' | 'start' | 'stop';

const t = getTranslations('Api');

/** Тело ошибки: текст для человека и код для кода, чтобы не разбирать русский текст. */
function fail(status: number, message: string, code: string): Response {
  // Каждый раз новый Response: тело это поток, его можно отдать только один раз.
  return Response.json({ message, code }, { status });
}

function disabled(): Response {
  return fail(404, t('recordingDisabled'), 'disabled');
}

async function roomAndSession(
  req: Request,
  params: Params['params'],
): Promise<{ roomId: string; name: string; identity: string } | Response> {
  const roomId = (await params).roomId.toLowerCase();
  if (!isRoomId(roomId)) {
    return fail(404, t('badRoom'), 'bad_room');
  }
  const session = await verifySession(req.headers.get('authorization'), roomId);
  if (!session) {
    return fail(401, t('recordingUnauthorized'), 'unauthorized');
  }
  return { roomId, ...session };
}

/**
 * Ошибки call-recorder-service словами для участника. Соответствие его ответам
 * (README.md в CallRecorderService): 404 значит «записи нет», и смысл зависит
 * от операции. Для чтения это не ошибка, а обычный ответ «не записывается»; на старт
 * «в комнате пока никого нет» (сервис не нашёл комнату в LiveKit); на стоп 404 быть не должно,
 * но на всякий случай «нечего останавливать». 409 на старт «запись уже идёт».
 * Участнику отказы уходят как 409: действие сейчас невозможно, а не «не найдено».
 * 502, таймаут и всё прочее одинаково «сервис недоступен».
 */
function recordingError(error: unknown, op: Operation): Response {
  if (error instanceof CallRecorderServiceError) {
    if (error.status === 404) {
      switch (op) {
        case 'status': {
          const body: RecordingStatusResponse = { enabled: true, recording: null };
          return Response.json(body);
        }
        case 'start':
          return fail(409, t('emptyRoom'), 'empty_room');
        case 'stop':
          return fail(409, t('notRecording'), 'not_recording');
      }
    }
    if (error.status === 409) {
      return fail(409, t('alreadyRecording'), 'already_recording');
    }
    console.error(`call-recorder-service ${op} answered ${error.status}: ${error.message}`);
  } else {
    console.error(`recording ${op} failed: ${errorMessage(error)}`);
  }
  return fail(502, t('recordingUnavailable'), 'unavailable');
}

export async function GET(req: Request, { params }: Params): Promise<Response> {
  const ctx = await roomAndSession(req, params);
  if (ctx instanceof Response) {
    return ctx;
  }
  if (!recordingEnabled()) {
    const body: RecordingStatusResponse = { enabled: false, recording: null };
    return Response.json(body);
  }
  try {
    const body: RecordingStatusResponse = {
      enabled: true,
      recording: await currentRecording(ctx.roomId),
    };
    return Response.json(body);
  } catch (e) {
    return recordingError(e, 'status');
  }
}

export async function POST(req: Request, { params }: Params): Promise<Response> {
  const ctx = await roomAndSession(req, params);
  if (ctx instanceof Response) {
    return ctx;
  }
  if (!recordingEnabled()) {
    return disabled();
  }
  try {
    const recording = await startRecording(ctx.roomId, {
      identity: ctx.identity,
      name: ctx.name,
    });
    return Response.json(recording, { status: 201 });
  } catch (e) {
    return recordingError(e, 'start');
  }
}

export async function DELETE(req: Request, { params }: Params): Promise<Response> {
  const ctx = await roomAndSession(req, params);
  if (ctx instanceof Response) {
    return ctx;
  }
  if (!recordingEnabled()) {
    return disabled();
  }
  try {
    return Response.json(await stopRecording(ctx.roomId));
  } catch (e) {
    return recordingError(e, 'stop');
  }
}
