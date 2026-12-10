import { describe, expect, it } from 'vitest';
import { RELEASE_MS, SILENCE, smoothLevel, toLevel } from './mic-level';

describe('toLevel', () => {
  it('тишина и шум ниже порога дают ноль', () => {
    expect(toLevel(0)).toBe(0);
    expect(toLevel(SILENCE)).toBe(0);
  });

  it('растёт от порога и упирается в единицу', () => {
    expect(toLevel(0.2)).toBeGreaterThan(toLevel(0.1));
    expect(toLevel(1)).toBe(1);
  });

  // Шкала громкости из шапки mic-level.ts: порог и усиление должны ей соответствовать.
  it('шум не виден, обычная речь заливает иконку частично, громкая до верха', () => {
    expect(toLevel(0.1)).toBe(0);
    expect(toLevel(0.2)).toBeGreaterThan(0.25);
    expect(toLevel(0.25)).toBeLessThan(0.75);
    expect(toLevel(0.4)).toBe(1);
  });
});

describe('smoothLevel', () => {
  it('поднимается быстрее, чем спадает', () => {
    const up = smoothLevel(0, 1, 16);
    const down = 1 - smoothLevel(1, 0, 16);
    expect(up).toBeGreaterThan(down);
  });

  it('за постоянную времени проходит ~63% пути', () => {
    expect(smoothLevel(1, 0, RELEASE_MS)).toBeCloseTo(Math.exp(-1));
  });

  it('не зависит от разбиения на кадры', () => {
    let twoSteps = smoothLevel(0, 1, 8);
    twoSteps = smoothLevel(twoSteps, 1, 8);
    expect(twoSteps).toBeCloseTo(smoothLevel(0, 1, 16));
  });
});
