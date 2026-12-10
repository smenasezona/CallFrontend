import {
  joinToken,
  livekitUnavailable,
  livekitWsUrl,
  MAX_PARTICIPANTS,
  roomState,
} from '../../../../../lib/livekit';
import { isAvatarSeed, isColor, pickColor } from '../../../../../lib/avatar';
import { getTranslations } from '../../../../../lib/i18n';
import { isRoomId } from '../../../../../lib/room-id';
import type { TokenResponse } from '../../../../../lib/types';

const NAME_MAX = 60;
const t = getTranslations('Api');

export async function POST(
  req: Request,
  { params }: { params: Promise<{ roomId: string }> },
): Promise<Response> {
  const roomId = (await params).roomId.toLowerCase();
  if (!isRoomId(roomId)) {
    return Response.json({ message: t('badRoom') }, { status: 404 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    name?: unknown;
    avatar?: unknown;
    color?: unknown;
  };
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, NAME_MAX) : '';
  if (!name) {
    return Response.json({ message: t('nameRequired') }, { status: 400 });
  }

  let state: Awaited<ReturnType<typeof roomState>>;
  try {
    state = await roomState(roomId);
  } catch (e) {
    return livekitUnavailable(e);
  }
  if (state.online >= MAX_PARTICIPANTS) {
    return Response.json({ message: t('roomFull', { max: MAX_PARTICIPANTS }) }, { status: 409 });
  }

  const avatar = isAvatarSeed(body.avatar) ? body.avatar : undefined;
  // Цвет, который браузер показал на экране входа, оставляем, если его не успели занять
  const color =
    isColor(body.color) && !state.takenColors.includes(body.color)
      ? body.color
      : pickColor(avatar ?? '', state.takenColors);
  const { token, identity } = await joinToken(roomId, name, avatar, color);
  const response: TokenResponse = {
    url: livekitWsUrl(),
    token,
    identity,
    name,
    room_id: roomId,
    color,
  };
  return Response.json(response);
}
