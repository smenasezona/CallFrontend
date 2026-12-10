import type { ReceivedChatMessage } from '@livekit/components-core';
import { describe, expect, it } from 'vitest';
import { groupMessages } from './chat';

function msg(
  id: string,
  timestamp: number,
  from: { identity: string; name?: string; isLocal?: boolean } | undefined,
  message = id,
): ReceivedChatMessage {
  return { id, timestamp, message, from } as unknown as ReceivedChatMessage;
}

const me = { identity: 'g_me', name: 'Арсений', isLocal: true };
const her = { identity: 'g_her', name: 'Мария', isLocal: false };

describe('groupMessages', () => {
  it('подряд идущие сообщения одного автора в пределах трёх минут в одной группе', () => {
    const t = 1_700_000_000_000;
    const groups = groupMessages([
      msg('1', t, her),
      msg('2', t + 60_000, her),
      msg('3', t + 60_000 + 179_000, her),
    ]);
    expect(groups).toHaveLength(1);
    expect(groups[0].author).toBe('Мария');
    expect(groups[0].mine).toBe(false);
    expect(groups[0].timestamp).toBe(t);
    expect(groups[0].messages.map((m) => m.id)).toEqual(['1', '2', '3']);
  });

  it('новая группа после паузы в три минуты или при смене автора', () => {
    const t = 1_700_000_000_000;
    const groups = groupMessages([
      msg('1', t, her),
      msg('2', t + 180_000, her),
      msg('3', t + 180_001, me),
      msg('4', t + 180_002, her),
    ]);
    expect(groups.map((g) => g.author)).toEqual(['Мария', 'Мария', 'Вы', 'Мария']);
    expect(groups[2].mine).toBe(true);
  });

  it('без имени показывает identity, без отправителя «Участник»', () => {
    const groups = groupMessages([
      msg('1', 1, { identity: 'g_x', isLocal: false }),
      msg('2', 2, undefined),
    ]);
    expect(groups.map((g) => g.author)).toEqual(['g_x', 'Участник']);
  });

  it('ключ группы уникален по автору и первому сообщению', () => {
    const groups = groupMessages([msg('1', 1, her), msg('2', 2, me), msg('3', 3, her)]);
    expect(new Set(groups.map((g) => g.key)).size).toBe(3);
  });
});
