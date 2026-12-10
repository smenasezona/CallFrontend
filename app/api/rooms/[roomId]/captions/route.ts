import {
  captionsEnabled,
  currentCaptions,
  startCaptions,
  stopCaptions,
} from '../../../../../lib/captions';
import { errorMessage } from '../../../../../lib/http';
import { getTranslations } from '../../../../../lib/i18n';
import { CallRecorderServiceError } from '../../../../../lib/recording';
import { isRoomId } from '../../../../../lib/room-id';
import { verifySession } from '../../../../../lib/session-token';
import type { CaptionsStatusResponse } from '../../../../../lib/types';

// Управление субтитрами комнаты: GET состояние, POST включить, DELETE выключить. Делает это
// call-recorder-service (CallManagerService): диспатчит и снимает агента субтитров. Приложение
// только проверяет, что просит участник комнаты (токен LiveKit в Authorization: Bearer), как у
// записи (app/api/rooms/[roomId]/recording/route.ts), и переводит ответы на русский.

type Params = { params: Promise<{ roomId: string }> };
type Operation = 'status' | 'start' | 'stop';

const t = getTranslations('Api');

function fail(status: number, message: string, code: string): Response {
  return Response.json({ message, code }, { status });
}

function disabled(): Response {
  return fail(404, t('captionsDisabled'), 'disabled');
}

async function roomAndSession(
  req: Request,
  params: Params['params'],
): Promise<{ roomId: string } | Response> {
  const roomId = (await params).roomId.toLowerCase();
  if (!isRoomId(roomId)) {
    return fail(404, t('badRoom'), 'bad_room');
  }
  const session = await verifySession(req.headers.get('authorization'), roomId);
  if (!session) {
    return fail(401, t('captionsUnauthorized'), 'unauthorized');
  }
  return { roomId };
}

/**
 * Ошибки сервиса словами для участника (README CallManagerService, «API»): 404 на старт
 * значит «в комнате никого нет», на чтение «субтитров нет», 409 на старт «уже включены».
 * Участнику отказы уходят как 409: действие сейчас невозможно, а не «не найдено».
 */
function captionsError(error: unknown, op: Operation): Response {
  if (error instanceof CallRecorderServiceError) {
    if (error.status === 404) {
      switch (op) {
        case 'status': {
          // 404 на чтение это штатное «субтитров нет», а не ошибка: обычный 200 без диспатча.
          const body: CaptionsStatusResponse = { enabled: true, captions: null };
          return Response.json(body);
        }
        case 'start':
          return fail(409, t('emptyRoom'), 'empty_room');
        case 'stop':
          return fail(409, t('captionsNotRunning'), 'not_running');
      }
    }
    // 409 сервис отдаёт только на start; на stop его нет по контракту (404 или 502), так что
    // любой другой 409 это неожиданный ответ, и он уходит в 502 ниже, а не в «уже включены».
    if (error.status === 409 && op === 'start') {
      return fail(409, t('captionsAlreadyRunning'), 'already_running');
    }
    console.error(
      `call-recorder-service captions ${op} answered ${error.status}: ${error.message}`,
    );
  } else {
    console.error(`captions ${op} failed: ${errorMessage(error)}`);
  }
  return fail(502, t('captionsUnavailable'), 'unavailable');
}

export async function GET(req: Request, { params }: Params): Promise<Response> {
  const ctx = await roomAndSession(req, params);
  if (ctx instanceof Response) {
    return ctx;
  }
  if (!captionsEnabled()) {
    const body: CaptionsStatusResponse = { enabled: false, captions: null };
    return Response.json(body);
  }
  try {
    const body: CaptionsStatusResponse = {
      enabled: true,
      captions: await currentCaptions(ctx.roomId),
    };
    return Response.json(body);
  } catch (e) {
    return captionsError(e, 'status');
  }
}

export async function POST(req: Request, { params }: Params): Promise<Response> {
  const ctx = await roomAndSession(req, params);
  if (ctx instanceof Response) {
    return ctx;
  }
  if (!captionsEnabled()) {
    return disabled();
  }
  try {
    return Response.json(await startCaptions(ctx.roomId), { status: 201 });
  } catch (e) {
    return captionsError(e, 'start');
  }
}

export async function DELETE(req: Request, { params }: Params): Promise<Response> {
  const ctx = await roomAndSession(req, params);
  if (ctx instanceof Response) {
    return ctx;
  }
  if (!captionsEnabled()) {
    return disabled();
  }
  try {
    return Response.json(await stopCaptions(ctx.roomId));
  } catch (e) {
    return captionsError(e, 'stop');
  }
}
