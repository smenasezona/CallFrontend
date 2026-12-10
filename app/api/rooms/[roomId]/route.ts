import { captionsEnabled } from '../../../../lib/captions';
import { getTranslations } from '../../../../lib/i18n';
import { roomLink } from '../../../../lib/links';
import { livekitUnavailable, roomState } from '../../../../lib/livekit';
import { recordingEnabled } from '../../../../lib/recording';
import { isRoomId } from '../../../../lib/room-id';
import type { RoomInfo } from '../../../../lib/types';

const t = getTranslations('Api');

export async function GET(
  req: Request,
  { params }: { params: Promise<{ roomId: string }> },
): Promise<Response> {
  const roomId = (await params).roomId.toLowerCase();
  if (!isRoomId(roomId)) {
    return Response.json({ message: t('badRoom') }, { status: 404 });
  }
  let state: Awaited<ReturnType<typeof roomState>>;
  try {
    state = await roomState(roomId);
  } catch (e) {
    return livekitUnavailable(e);
  }
  const body: RoomInfo = {
    room_id: roomId,
    link: roomLink(req.headers, roomId),
    participants_online: state.online,
    taken_colors: state.takenColors,
    recording_enabled: recordingEnabled(),
    captions_enabled: captionsEnabled(),
  };
  return Response.json(body);
}
