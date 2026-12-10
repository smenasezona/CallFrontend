import 'server-only';
import { TokenVerifier } from 'livekit-server-sdk';
import { errorMessage } from './http';

export interface SessionIdentity {
  identity: string;
  name: string;
}

/**
 * Кто просит управлять записью: участник присылает свой токен LiveKit (тот, что получил в
 * POST /api/rooms/[roomId]/token) заголовком Authorization: Bearer. Подпись проверяется
 * нашим же ключом API, грант должен быть на эту комнату. Так управлять записью может любой,
 * кто в комнате, и никто снаружи.
 */
export async function verifySession(
  authorization: string | null,
  roomId: string,
): Promise<SessionIdentity | null> {
  if (!authorization?.startsWith('Bearer ')) {
    return null;
  }
  const token = authorization.slice('Bearer '.length).trim();
  if (!token) {
    return null;
  }
  // Без ключа проверять нечем: с пустым секретом прошёл бы токен, подписанный пустой строкой.
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  if (!apiKey || !apiSecret) {
    console.error('verifySession: LIVEKIT_API_KEY / LIVEKIT_API_SECRET are not set');
    return null;
  }
  try {
    const grants = await new TokenVerifier(apiKey, apiSecret).verify(token);
    if (!grants.sub || grants.video?.room !== roomId || !grants.video.roomJoin) {
      return null;
    }
    return { identity: grants.sub, name: grants.name || grants.sub };
  } catch (e) {
    // Клиенту отказ без подробностей, в логе причина. Истёкший токен, чужая подпись, не JWT
    // это штатные отказы (warn), всё остальное ошибка SDK, а не плохой токен (error).
    const message = `verifySession: token for ${roomId} rejected: ${errorMessage(e)}`;
    if (isJwtError(e)) {
      console.warn(message);
    } else {
      console.error(message);
    }
    return null;
  }
}

/** Ошибки проверки токена из jose (внутри livekit-server-sdk) несут код ERR_JWT_* или ERR_JWS_*. */
function isJwtError(e: unknown): boolean {
  return (
    e instanceof Error && 'code' in e && typeof e.code === 'string' && e.code.startsWith('ERR_JW')
  );
}
