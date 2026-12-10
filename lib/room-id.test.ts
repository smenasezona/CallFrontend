import { describe, expect, it } from 'vitest';
import { generateRoomId, isRoomId } from './room-id';

describe('generateRoomId', () => {
  it('даёт xxx-xxxx-xxx строчными латинскими без l и o', () => {
    for (let i = 0; i < 500; i++) {
      const id = generateRoomId();
      expect(id).toMatch(/^[a-z]{3}-[a-z]{4}-[a-z]{3}$/);
      expect(id).not.toMatch(/[lo]/);
      expect(isRoomId(id)).toBe(true);
    }
  });

  it('не повторяется', () => {
    const ids = new Set(Array.from({ length: 200 }, generateRoomId));
    expect(ids.size).toBe(200);
  });
});

describe('isRoomId', () => {
  it('принимает только формат ссылки', () => {
    expect(isRoomId('abc-defg-hij')).toBe(true);
    expect(isRoomId('ABC-DEFG-HIJ')).toBe(false);
    expect(isRoomId('abc-defg-hil')).toBe(false);
    expect(isRoomId('abo-defg-hij')).toBe(false);
    expect(isRoomId('abcd-efg-hij')).toBe(false);
    expect(isRoomId('abc-defg-hij/')).toBe(false);
    expect(isRoomId('')).toBe(false);
  });
});
