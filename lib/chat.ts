import type { ReceivedChatMessage } from '@livekit/components-core';
import { getTranslations, LOCALE } from './i18n';

const GROUP_WINDOW_MS = 3 * 60_000;

export interface MessageGroup {
  key: string;
  author: string;
  mine: boolean;
  timestamp: number;
  messages: ReceivedChatMessage[];
}

export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
}

/** Подряд идущие сообщения одного автора в пределах трёх минут показываем одной группой. */
export function groupMessages(messages: readonly ReceivedChatMessage[]): MessageGroup[] {
  const t = getTranslations('Common');
  const groups: MessageGroup[] = [];
  for (const msg of messages) {
    const mine = msg.from?.isLocal ?? false;
    const authorKey = mine ? 'local' : (msg.from?.identity ?? 'unknown');
    const last = groups[groups.length - 1];
    const lastMessage = last?.messages[last.messages.length - 1];
    if (
      last &&
      last.key.startsWith(`${authorKey}:`) &&
      lastMessage &&
      msg.timestamp - lastMessage.timestamp < GROUP_WINDOW_MS
    ) {
      last.messages.push(msg);
      continue;
    }
    groups.push({
      key: `${authorKey}:${msg.id}`,
      author: mine ? t('you') : msg.from?.name || msg.from?.identity || t('participant'),
      mine,
      timestamp: msg.timestamp,
      messages: [msg],
    });
  }
  return groups;
}
