import { describe, expect, it } from 'vitest';
import { colorOf, isAvatarSeed, isColor, PALETTE, pickColor } from './avatar';

describe('pickColor', () => {
  it('детерминирован по seed и попадает в палитру', () => {
    const a = pickColor('0123456789ab', []);
    expect(a).toBe(pickColor('0123456789ab', []));
    expect(isColor(a)).toBe(true);
  });

  it('берёт первый свободный цвет после занятого', () => {
    const want = pickColor('seed', []);
    const next = pickColor('seed', [want]);
    expect(next).toBe((want + 1) % PALETTE.length);
  });

  it('когда все заняты, возвращает свой цвет', () => {
    const all = PALETTE.map((_, i) => i);
    expect(pickColor('seed', all)).toBe(pickColor('seed', []));
  });
});

describe('colorOf', () => {
  it('читает атрибут color', () => {
    expect(colorOf({ color: '3' }, 'g_1')).toBe(3);
  });

  it('без атрибута или с битым считает по seed или identity', () => {
    const byIdentity = colorOf(undefined, 'g_1');
    expect(isColor(byIdentity)).toBe(true);
    expect(colorOf({ color: 'x' }, 'g_1')).toBe(byIdentity);
    expect(colorOf({ color: String(PALETTE.length) }, 'g_1')).toBe(byIdentity);
    expect(colorOf({ avatar: 'abcdefabcdef' }, 'g_1')).toBe(pickColor('abcdefabcdef', []));
  });
});

describe('PALETTE', () => {
  it('цветов хватает на комнату и они не повторяются', () => {
    expect(PALETTE).toHaveLength(100);
    const all = PALETTE.flat();
    expect(new Set(all).size).toBe(all.length);
  });
});

describe('isColor, isAvatarSeed', () => {
  it('границы палитры и формат seed', () => {
    expect(isColor(0)).toBe(true);
    expect(isColor(PALETTE.length - 1)).toBe(true);
    expect(isColor(PALETTE.length)).toBe(false);
    expect(isColor(-1)).toBe(false);
    expect(isColor(1.5)).toBe(false);
    expect(isColor('1')).toBe(false);
    expect(isAvatarSeed('0123456789ab')).toBe(true);
    expect(isAvatarSeed('0123456789AB')).toBe(false);
    expect(isAvatarSeed('0123456789')).toBe(false);
    expect(isAvatarSeed(null)).toBe(false);
  });
});
