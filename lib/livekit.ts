import 'server-only';
import { randomBytes } from 'node:crypto';
import { ParticipantInfo_Kind } from '@livekit/protocol';
import { AccessToken, RoomServiceClient } from 'livekit-server-sdk';
import { AVATAR_ATTRIBUTE, COLOR_ATTRIBUTE, colorOf } from './avatar';
import { isCaptionsAgent } from './captions-agent';
import { errorMessage } from './http';
import { getTranslations } from './i18n';

function env(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} is not set`);
  }
  return value;
}

/** Целое из переменной окружения; пустое или битое значение даёт fallback, а не NaN. */
function envInt(name: string, fallback: number): number {
  const value = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

export const MAX_PARTICIPANTS = envInt('ROOM_MAX_PARTICIPANTS', 100);
const TOKEN_TTL = process.env.TOKEN_TTL ?? '6h';

/** Адрес, который отдаём браузеру: LIVEKIT_WS_URL или LIVEKIT_URL со схемой ws(s). */
export function livekitWsUrl(): string {
  return process.env.LIVEKIT_WS_URL || env('LIVEKIT_URL').replace(/^http/, 'ws');
}

let roomService: RoomServiceClient | null = null;
function rooms(): RoomServiceClient {
  roomService ??= new RoomServiceClient(
    env('LIVEKIT_URL'),
    env('LIVEKIT_API_KEY'),
    env('LIVEKIT_API_SECRET'),
  );
  return roomService;
}

/**
 * Сколько людей сейчас в комнате и какие цвета аватаров заняты. Комнаты нет в LiveKit, значит 0.
 * Агент субтитров (lib/captions-agent.ts) не человек: места и цвета не занимает.
 */
export async function roomState(
  roomId: string,
): Promise<{ online: number; takenColors: number[] }> {
  const list = await rooms().listRooms([roomId]);
  if (!list[0]?.numParticipants) {
    return { online: 0, takenColors: [] };
  }
  // Как isAgentParticipant на клиенте (lib/participants.ts): любой агент LiveKit или наш по атрибуту.
  const participants = (await rooms().listParticipants(roomId)).filter(
    (p) => p.kind !== ParticipantInfo_Kind.AGENT && !isCaptionsAgent(p.attributes),
  );
  return {
    online: participants.length,
    takenColors: participants.map((p) => colorOf(p.attributes, p.identity)),
  };
}

/**
 * Токен на вход. Участники анонимные: identity случайная, в LiveKit уходят только имя,
 * seed аватара из браузера и цвет аватара (атрибуты avatar и color, см. lib/avatar.ts).
 * Комнату LiveKit создаёт сам при первом входе (room.auto_create: true в его конфиге).
 */
export async function joinToken(
  roomId: string,
  name: string,
  avatar: string | undefined,
  color: number,
): Promise<{ token: string; identity: string }> {
  const identity = `g_${randomBytes(6).toString('hex')}`;
  const at = new AccessToken(env('LIVEKIT_API_KEY'), env('LIVEKIT_API_SECRET'), {
    identity,
    name,
    ttl: TOKEN_TTL,
    attributes: {
      ...(avatar ? { [AVATAR_ATTRIBUTE]: avatar } : {}),
      [COLOR_ATTRIBUTE]: String(color),
    },
  });
  at.addGrant({
    room: roomId,
    roomJoin: true,
    canPublish: true,
    canSubscribe: true,
    canPublishData: true,
  });
  return { token: await at.toJwt(), identity };
}

/**
 * LiveKit не ответил или отверг ключ. Причина уходит в логи пода и в ответ: клиенту она
 * нужна, чтобы отличить «сервер недоступен» от «ключ не совпадает».
 */
export function livekitUnavailable(error: unknown): Response {
  const detail = errorMessage(error);
  console.error(`LiveKit API ${process.env.LIVEKIT_URL} failed: ${detail}`);
  return Response.json(
    { message: getTranslations('Api')('livekitUnavailable'), detail },
    { status: 502 },
  );
}
