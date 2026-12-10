import { roomLink } from '../../../lib/links';
import { generateRoomId } from '../../../lib/room-id';
import type { CreateRoomResponse } from '../../../lib/types';

// «Создать встречу»: выдаём новую ссылку. Саму комнату LiveKit создаст при первом входе,
// поэтому ссылка живёт, пока её не открыли, и снова работает после того, как все вышли.
export async function POST(req: Request): Promise<Response> {
  const roomId = generateRoomId();
  const body: CreateRoomResponse = { room_id: roomId, link: roomLink(req.headers, roomId) };
  return Response.json(body);
}
