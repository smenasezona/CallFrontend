import { describe, expect, it } from 'vitest';
import {
  clampShare,
  DEFAULT_SHARE,
  MAX_SHARE,
  MIN_SHARE,
  MIN_WIDTH_PX,
  parseShare,
} from './carousel-width';

describe('clampShare', () => {
  it('держит долю в границах', () => {
    expect(clampShare(0.3)).toBe(0.3);
    expect(clampShare(0)).toBe(MIN_SHARE);
    expect(clampShare(0.9)).toBe(MAX_SHARE);
  });

  it('на узкой раскладке нижняя граница — минимум в пикселях', () => {
    const width = 1000;
    expect(clampShare(0.1, width)).toBeCloseTo(MIN_WIDTH_PX / width);
    expect(clampShare(0.3, width)).toBe(0.3);
  });

  it('на широкой раскладке нижняя граница — доля', () => {
    expect(clampShare(0.05, 4000)).toBe(MIN_SHARE);
  });

  it('на крошечной раскладке минимум не перерастает максимум', () => {
    expect(clampShare(0.1, 200)).toBe(MAX_SHARE);
  });

  it('NaN и бесконечность дают значение по умолчанию', () => {
    expect(clampShare(NaN)).toBe(DEFAULT_SHARE);
    expect(clampShare(Infinity)).toBe(DEFAULT_SHARE);
  });
});

describe('parseShare', () => {
  it('пустое хранилище — значение по умолчанию', () => {
    expect(parseShare(null)).toBe(DEFAULT_SHARE);
    expect(parseShare('')).toBe(DEFAULT_SHARE);
  });

  it('число из хранилища проходит через границы', () => {
    expect(parseShare('0.25')).toBe(0.25);
    expect(parseShare('5')).toBe(MAX_SHARE);
  });

  it('мусор в хранилище — значение по умолчанию', () => {
    expect(parseShare('wide')).toBe(DEFAULT_SHARE);
  });
});
