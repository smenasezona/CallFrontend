import { useMemo } from 'react';
import { ru } from './ru';

/**
 * Доступ к словарю интерфейса (ru.ts). Язык пока один, русский, поэтому выбора языка здесь нет:
 * компоненты берут переводчик хуком useTranslations('Controls'), серверные компоненты, роуты
 * /api и lib/ тем же способом через getTranslations, дальше t('chat'). Подстановки в строке
 * пишутся как {name} и заполняются вторым аргументом: t('participants', { count: 3 }).
 * Ключи типизированы по словарю: опечатка не пройдёт typecheck.
 *
 * Второй язык: рядом с ru.ts положить en.ts с тем же набором ключей (тип Dictionary это
 * проверит), выбрать язык по Accept-Language, cookie или ?lang и отдавать его словарь отсюда:
 * в useTranslations через React-контекст, в getTranslations через headers()/cookies() Next
 * (тогда он станет async, как в next-intl). Вызовы t() в компонентах и роутах не меняются,
 * но сами вызовы getTranslations, которые сейчас стоят на уровне модуля (роуты /api,
 * app/layout.tsx, lib/http.ts, lib/metadata.ts), переедут внутрь обработчиков: на уровне
 * модуля запроса ещё нет, и язык там взять неоткуда.
 */

/** lang у <html> и локаль форматирования времени (чат, транскрипт). */
export const LOCALE = 'ru';
/** og:locale для превью ссылки. */
export const OG_LOCALE = 'ru_RU';

export type Dictionary = typeof ru;
export type Namespace = keyof Dictionary;
export type Params = Record<string, string | number>;
export type Translator<N extends Namespace> = (key: keyof Dictionary[N], params?: Params) => string;

/** Подставляет params в плейсхолдеры {name}; плейсхолдер без значения остаётся как есть. */
export function fill(template: string, params?: Params): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (match, name: string) =>
    name in params ? String(params[name]) : match,
  );
}

/** Переводчик одной группы словаря для серверного кода и lib/. */
export function getTranslations<N extends Namespace>(namespace: N): Translator<N> {
  const table: Record<string, string> = ru[namespace];
  return (key, params) => fill(table[key as string], params);
}

/**
 * То же для компонентов. Переводчик стабилен между рендерами: его можно класть в зависимости
 * эффектов и useCallback, не вызывая перезапуск.
 */
export function useTranslations<N extends Namespace>(namespace: N): Translator<N> {
  return useMemo(() => getTranslations(namespace), [namespace]);
}
