import { describe, expect, it } from 'vitest';
import { fill, getTranslations } from './index';
import { ru } from './ru';

describe('fill', () => {
  it('подставляет параметры по имени, числа тоже', () => {
    expect(fill('участников: {count}', { count: 3 })).toBe('участников: 3');
    expect(fill('{a} и {b}, снова {a}', { a: 'раз', b: 'два' })).toBe('раз и два, снова раз');
  });

  it('без параметров строка не меняется, незнакомый плейсхолдер остаётся как есть', () => {
    expect(fill('Причина: {reason}')).toBe('Причина: {reason}');
    expect(fill('Причина: {reason}', { other: 1 })).toBe('Причина: {reason}');
  });
});

describe('getTranslations', () => {
  it('отдаёт строку словаря по группе и ключу, с подстановкой', () => {
    expect(getTranslations('Common')('you')).toBe(ru.Common.you);
    expect(getTranslations('TopBar')('participants', { count: 2 })).toBe('участников: 2');
    expect(getTranslations('Meta')('pageTitle', { page: 'Встреча' })).toBe('mymeet.ai · Встреча');
  });
});

describe('словарь ru', () => {
  it('в каждой строке есть текст, фигурные скобки только у плейсхолдеров', () => {
    for (const [group, table] of Object.entries(ru)) {
      for (const [key, value] of Object.entries(table)) {
        expect(value.trim(), `${group}.${key}`).not.toBe('');
        expect(value.replace(/\{\w+\}/g, ''), `${group}.${key}`).not.toMatch(/[{}]/);
      }
    }
  });
});
