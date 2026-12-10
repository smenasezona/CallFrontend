// Транскрипт звонка из text stream-ов lk.transcription, которые публикует агент субтитров
// (CallManagerService, README «Живые субтитры»). Каждое обновление реплики это отдельный
// короткий stream от имени говорящего с атрибутами: lk.segment_id (один id на реплику,
// промежуточные варианты заменяют текст), lk.transcription_final, lk.transcribed_track_id,
// lk.transcription_language, mymeet.stt. Здесь чистая логика: что помнить, как показывать.

import { LOCALE } from './i18n';

export const TRANSCRIPTION_TOPIC = 'lk.transcription';
export const ATTR_SEGMENT_ID = 'lk.segment_id';
export const ATTR_FINAL = 'lk.transcription_final';
export const ATTR_PROVIDER = 'mymeet.stt';

/** Сколько реплик помним: старые финалы уходят первыми, панель и так столько не покажет. */
export const MAX_SEGMENTS = 500;
/** Реплика на экране поверх видео живёт столько после последнего обновления. */
export const OVERLAY_TTL_MS = 5000;
/** Сколько реплик показываем поверх видео разом. */
export const OVERLAY_LINES = 2;
/** Подряд идущие реплики одного говорящего в пределах этого времени в одной группе панели. */
// Пауза между соседними репликами, при которой они ещё в одной группе: цепочка, как у сообщений
// чата (lib/chat.ts), поэтому группа непрерывного монолога может быть длиннее минуты.
const GROUP_WINDOW_MS = 60_000;

export interface TranscriptSegment {
  id: string;
  identity: string;
  /** Имя говорящего на момент реплики: ушедшего участника в комнате уже не найти. */
  name: string;
  text: string;
  final: boolean;
  /** Когда реплика появилась впервые (мс, Date.now()). */
  startedAt: number;
  /** Последнее обновление: по нему реплика уходит с экрана. */
  updatedAt: number;
  provider: string;
}

export interface TranscriptUpdate {
  attributes: Record<string, string>;
  identity: string;
  name: string;
  text: string;
  now: number;
}

/**
 * Применяет обновление к списку реплик: по segment_id заменяет текст существующей или
 * добавляет новую. Пустой текст, финальный или промежуточный (сервер снял реплику, сессия
 * STT умерла), убирает её, если финального текста не было. Список отсортирован по времени
 * появления; лишние старые финалы отбрасываются.
 * Если менять нечего, возвращает тот же массив: setSegments тогда не перерисовывает.
 */
export function applyTranscriptUpdate(
  segments: TranscriptSegment[],
  update: TranscriptUpdate,
): TranscriptSegment[] {
  const id = update.attributes[ATTR_SEGMENT_ID];
  if (!id) {
    return segments;
  }
  const final = update.attributes[ATTR_FINAL] === 'true';
  const text = update.text.trim();
  const index = segments.findIndex((s) => s.id === id);
  if (index === -1) {
    if (!text) {
      return segments;
    }
    const next = [
      ...segments,
      {
        id,
        identity: update.identity,
        name: update.name,
        text,
        final,
        startedAt: update.now,
        updatedAt: update.now,
        provider: update.attributes[ATTR_PROVIDER] ?? '',
      },
    ];
    return trim(next);
  }
  const current = segments[index];
  if (current.final && !final) {
    return segments; // запоздавший промежуточный вариант после финала
  }
  if (!text) {
    return segments.filter((s) => s.id !== id);
  }
  if (current.text === text && current.final === final) {
    // Повтор того же обновления (переотправка stream-а): менять нечего, и updatedAt не
    // сдвигаем, дубль не продлевает реплику на экране.
    return segments;
  }
  const next = [...segments];
  // name не обновляем: имя говорящего фиксируется, когда реплика появилась.
  next[index] = { ...current, text, final, updatedAt: update.now };
  return next;
}

function trim(segments: TranscriptSegment[]): TranscriptSegment[] {
  if (segments.length <= MAX_SEGMENTS) {
    return segments;
  }
  // Сначала старые финалы, незаконченные реплики остаются.
  let excess = segments.length - MAX_SEGMENTS;
  const kept = segments.filter((s) => {
    if (excess > 0 && s.final) {
      excess -= 1;
      return false;
    }
    return true;
  });
  // Финалов не хватило: агент шлёт промежуточные с новыми id и не закрывает их. Потолок
  // всё равно MAX_SEGMENTS, уходят самые старые незаконченные.
  return excess > 0 ? kept.slice(excess) : kept;
}

/** Что показать поверх видео сейчас: последние реплики, не старше OVERLAY_TTL_MS. */
export function overlayLines(
  segments: readonly TranscriptSegment[],
  now: number,
  lines = OVERLAY_LINES,
): TranscriptSegment[] {
  const fresh = segments.filter((s) => now - s.updatedAt < OVERLAY_TTL_MS);
  return fresh.slice(-lines);
}

/**
 * Ближайший момент, когда показанные реплики надо перерисовать без новых (мс), или null.
 * Считает overlayLines заново, хотя оверлей уже посчитал их для рендера: передавать их сюда
 * из эффекта значило бы зависеть от нового массива на каждый рендер и перевзводить таймер
 * без нужды, а два прохода по списку дешевле.
 */
export function nextOverlayExpiry(
  segments: readonly TranscriptSegment[],
  now: number,
  lines = OVERLAY_LINES,
): number | null {
  let next: number | null = null;
  for (const s of overlayLines(segments, now, lines)) {
    const at = s.updatedAt + OVERLAY_TTL_MS;
    if (next === null || at < next) {
      next = at;
    }
  }
  return next;
}

export interface TranscriptGroup {
  key: string;
  identity: string;
  name: string;
  mine: boolean;
  startedAt: number;
  segments: TranscriptSegment[];
}

/** Группы для панели: подряд идущие реплики одного говорящего с паузами меньше минуты. */
export function groupSegments(
  segments: readonly TranscriptSegment[],
  selfIdentity: string,
): TranscriptGroup[] {
  const groups: TranscriptGroup[] = [];
  for (const segment of segments) {
    const last = groups[groups.length - 1];
    const lastSegment = last?.segments[last.segments.length - 1];
    if (
      last &&
      last.identity === segment.identity &&
      lastSegment &&
      segment.startedAt - lastSegment.startedAt < GROUP_WINDOW_MS
    ) {
      // Мутация намеренная: groups и его массивы созданы в этом вызове и наружу ещё не ушли.
      last.segments.push(segment);
      continue;
    }
    groups.push({
      key: `${segment.identity}:${segment.id}`,
      identity: segment.identity,
      name: segment.name,
      mine: segment.identity === selfIdentity,
      startedAt: segment.startedAt,
      segments: [segment],
    });
  }
  return groups;
}

/** Текст транскрипта для буфера обмена: только финалы, по строке на реплику. */
export function transcriptText(segments: readonly TranscriptSegment[]): string {
  return segments
    .filter((s) => s.final && s.text)
    .map((s) => `[${formatTime(s.startedAt)}] ${s.name}: ${s.text}`)
    .join('\n');
}

/** Время реплики в часовом поясе читающего: как часы у него на экране, а не одно для всех. */
export function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' });
}
