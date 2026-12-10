'use client';

import { useRoomContext } from '@livekit/components-react';
import { RoomEvent, type RemoteParticipant } from 'livekit-client';
import { useEffect } from 'react';
import { createJoinGate, playJoinSound, sinkIdOf } from '../lib/join-sound';
import { emitMascot } from '../lib/mascot-events';
import { isAgentParticipant } from '../lib/participants';

// В lib.dom.d.ts у AudioContext ещё нет setSinkId, и есть он не во всех браузерах: без него
// сигнал идёт в системное устройство вывода.
type SinkContext = AudioContext & { setSinkId?: (sinkId: string) => Promise<void> };

// Дольше не ждём, пока контекст запустится: звук, сыгранный позже, уже ни о чём не говорит.
const RESUME_WAIT_MS = 200;

/**
 * Звук, когда в комнату входит другой участник. Свой вход и те, кто уже был в комнате, молчат:
 * до подключения livekit-client событий ParticipantConnected не шлёт. Скрытого участника egress
 * (запись) сервер остальным не показывает, за него звука тоже нет; агент субтитров виден, но
 * не человек, за него тоже тишина. На странице записи компонента нет, иначе сигнал попал бы
 * в файл.
 */
export default function JoinSound() {
  const room = useRoomContext();

  useEffect(() => {
    let ctx: SinkContext;
    try {
      ctx = new AudioContext({ latencyHint: 'interactive' });
    } catch {
      // Нет Web Audio или браузер не дал контекст: звонок важнее сигнала.
      return;
    }
    const gate = createJoinGate();
    let sinkId = '';

    // Без жеста пользователя Safari оставляет контекст в suspended (вошли без микрофона и
    // камеры). Запускаем его первым же кликом, как livekit-client делает со своим.
    const unlock = () => {
      if (ctx.state !== 'running') {
        ctx.resume().catch(() => {});
      }
    };

    const play = async () => {
      // Туда же, куда идёт звук звонка: динамики меняются в меню у микрофона.
      const wanted = sinkIdOf(room.getActiveDevice('audiooutput'));
      if (wanted !== sinkId && ctx.setSinkId) {
        try {
          await ctx.setSinkId(wanted);
          // Запоминаем только удавшуюся смену: после сбоя следующий сигнал попробует снова.
          sinkId = wanted;
        } catch (e) {
          // Устройство пропало или вывод сменить не дали: играем в текущее.
          console.warn('join sound: audio output', e);
        }
      }
      // Порядок важен: Chrome на смене устройства приостанавливает контекст, и сразу после
      // setSinkId он ещё suspended. resume() возвращает его в работу.
      if (ctx.state !== 'running') {
        try {
          await Promise.race([
            ctx.resume(),
            new Promise((resolve) => setTimeout(resolve, RESUME_WAIT_MS)),
          ]);
        } catch {
          // контекст уже закрыт: из комнаты вышли
        }
      }
      if (ctx.state === 'running') {
        playJoinSound(ctx);
      }
    };

    const seed = () => gate.present([...room.remoteParticipants.values()].map((p) => p.sid));
    const onJoined = (participant: RemoteParticipant) => {
      if (isAgentParticipant(participant)) {
        return;
      }
      if (gate.joined(participant.sid, performance.now())) {
        emitMascot({ type: 'join' });
        // Звонок важнее сигнала: что бы ни сломалось внутри, наружу уходит только предупреждение.
        play().catch((e: unknown) => console.warn('join sound failed', e));
      }
    };

    // Эффект мог запуститься и после подключения (повторный запуск в dev): тогда участники уже есть.
    seed();
    room.on(RoomEvent.Connected, seed);
    room.on(RoomEvent.ParticipantConnected, onJoined);
    document.addEventListener('click', unlock);

    return () => {
      room.off(RoomEvent.Connected, seed);
      room.off(RoomEvent.ParticipantConnected, onJoined);
      document.removeEventListener('click', unlock);
      ctx.close().catch(() => {});
    };
  }, [room]);

  return null;
}
