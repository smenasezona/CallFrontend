import { describe, expect, it } from 'vitest';
import {
  applyTranscriptUpdate,
  ATTR_FINAL,
  ATTR_SEGMENT_ID,
  groupSegments,
  MAX_SEGMENTS,
  nextOverlayExpiry,
  overlayLines,
  OVERLAY_TTL_MS,
  transcriptText,
  type TranscriptSegment,
} from './transcript';

const T = 1_700_000_000_000;

function update(
  id: string,
  text: string,
  final: boolean,
  now = T,
  who: { identity: string; name: string } = { identity: 'g_her', name: 'Мария' },
) {
  return {
    attributes: { [ATTR_SEGMENT_ID]: id, [ATTR_FINAL]: String(final), 'mymeet.stt': 'whisperx' },
    identity: who.identity,
    name: who.name,
    text,
    now,
  };
}

describe('applyTranscriptUpdate', () => {
  it('промежуточные варианты заменяют текст реплики, финал закрывает её', () => {
    let segments: TranscriptSegment[] = [];
    segments = applyTranscriptUpdate(segments, update('SG_1', 'Добрый', false));
    segments = applyTranscriptUpdate(segments, update('SG_1', 'Добрый день', false, T + 500));
    expect(segments).toHaveLength(1);
    expect(segments[0]).toMatchObject({
      id: 'SG_1',
      text: 'Добрый день',
      final: false,
      startedAt: T,
      updatedAt: T + 500,
      name: 'Мария',
      provider: 'whisperx',
    });
    segments = applyTranscriptUpdate(
      segments,
      update('SG_1', 'Добрый день, коллеги.', true, T + 900),
    );
    expect(segments[0]).toMatchObject({ text: 'Добрый день, коллеги.', final: true });
    // Запоздавший промежуточный вариант финал не перебивает.
    segments = applyTranscriptUpdate(segments, update('SG_1', 'Добрый де', false, T + 950));
    expect(segments[0].text).toBe('Добрый день, коллеги.');
    // Повтор того же обновления (переотправка) не создаёт новый массив и не сдвигает updatedAt.
    const same = applyTranscriptUpdate(
      segments,
      update('SG_1', 'Добрый день, коллеги.', true, T + 3000),
    );
    expect(same).toBe(segments);
    expect(same[0].updatedAt).toBe(T + 900);
  });

  it('пустой финал снимает реплику, пустая новая не добавляется, без id ничего не меняется', () => {
    // Пустой промежуточный тоже снимает незаконченную реплику.
    let unfinished = applyTranscriptUpdate([], update('SG_0', 'шум', false));
    unfinished = applyTranscriptUpdate(unfinished, update('SG_0', '', false, T + 100));
    expect(unfinished).toEqual([]);
    let segments = applyTranscriptUpdate([], update('SG_1', 'эм', false));
    segments = applyTranscriptUpdate(segments, update('SG_2', '', false));
    expect(segments.map((s) => s.id)).toEqual(['SG_1']);
    segments = applyTranscriptUpdate(segments, update('SG_1', '', true));
    expect(segments).toEqual([]);
    const noId = { ...update('SG_3', 'x', true), attributes: {} };
    expect(applyTranscriptUpdate(segments, noId)).toEqual([]);
  });

  it('держит не больше MAX_SEGMENTS, отбрасывая старые финалы', () => {
    let segments: TranscriptSegment[] = [];
    segments = applyTranscriptUpdate(segments, update('SG_open', 'говорю', false, T));
    for (let i = 0; i < MAX_SEGMENTS; i += 1) {
      segments = applyTranscriptUpdate(segments, update(`SG_${i}`, `реплика ${i}`, true, T + i));
    }
    expect(segments).toHaveLength(MAX_SEGMENTS);
    expect(segments[0].id).toBe('SG_open');
    expect(segments[1].id).toBe('SG_1');
  });
});

describe('trim', () => {
  it('держит потолок и для незаконченных реплик, когда финалов не хватает', () => {
    let segments: TranscriptSegment[] = [];
    for (let i = 0; i < MAX_SEGMENTS + 5; i += 1) {
      segments = applyTranscriptUpdate(segments, {
        attributes: { [ATTR_SEGMENT_ID]: `SG_${i}`, [ATTR_FINAL]: 'false' },
        identity: 'a',
        name: 'А',
        text: `реплика ${i}`,
        now: T + i,
      });
    }
    expect(segments).toHaveLength(MAX_SEGMENTS);
    expect(segments[0].id).toBe('SG_5');
    expect(segments[segments.length - 1].id).toBe(`SG_${MAX_SEGMENTS + 4}`);
  });
});

describe('overlay', () => {
  it('показывает последние две свежие реплики и знает, когда перерисоваться', () => {
    const segments = [
      update('SG_1', 'старая', true, T),
      update('SG_2', 'вторая', true, T + 4000),
      update('SG_3', 'третья', false, T + 4500),
    ].reduce(applyTranscriptUpdate, [] as TranscriptSegment[]);
    const now = T + 4600;
    expect(overlayLines(segments, now).map((s) => s.id)).toEqual(['SG_2', 'SG_3']);
    expect(overlayLines(segments, T + 4000 + OVERLAY_TTL_MS).map((s) => s.id)).toEqual(['SG_3']);
    // Срок считается по показанным строкам: SG_1 ещё свежая, но не показана.
    expect(nextOverlayExpiry(segments, now)).toBe(T + 4000 + OVERLAY_TTL_MS);
    expect(nextOverlayExpiry(segments, T + 60_000)).toBeNull();
  });
});

describe('groupSegments и transcriptText', () => {
  it('группирует подряд идущие реплики говорящего и помечает свои', () => {
    const me = { identity: 'g_me', name: 'Арсений' };
    const segments = [
      update('SG_1', 'Привет.', true, T),
      update('SG_2', 'Всем слышно?', true, T + 5000),
      update('SG_3', 'Да.', true, T + 7000, me),
      update('SG_4', 'Начнём.', false, T + 9000, me),
    ].reduce(applyTranscriptUpdate, [] as TranscriptSegment[]);
    const groups = groupSegments(segments, 'g_me');
    expect(groups.map((g) => [g.name, g.mine, g.segments.length])).toEqual([
      ['Мария', false, 2],
      ['Арсений', true, 2],
    ]);
    expect(transcriptText(segments)).toBe(
      ['Мария: Привет.', 'Мария: Всем слышно?', 'Арсений: Да.']
        .map((line) =>
          line.replace(
            /^/,
            `[${new Date(T).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}] `,
          ),
        )
        .join('\n'),
    );
  });
});
