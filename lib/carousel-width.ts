// Ширина списка участников в фокус-раскладке (колонка .lk-carousel рядом с демонстрацией
// экрана). Храним долю ширины раскладки, а не пиксели: раскладка у LiveKit пропорциональная
// (grid 1fr 5fr), и при открытии чата или смене размера окна колонка должна ужиматься
// вместе с остальным. В CSS доля уходит процентом в --meet-carousel-width, см. app/globals.css.

// Та же шестая часть, что у LiveKit по умолчанию.
export const DEFAULT_SHARE = 1 / 6;
export const MIN_SHARE = 0.1;
export const MAX_SHARE = 0.5;
// Уже плитка не читается: подпись имени и индикатор связи не помещаются.
export const MIN_WIDTH_PX = 160;
// Шаг стрелок на ручке с клавиатуры.
export const KEY_STEP = 0.02;

const STORAGE_KEY = 'meet-carousel-width';

// Доля в допустимых границах. layoutWidth — ширина раскладки без паддингов, если известна:
// на узком окне нижняя граница в пикселях важнее доли.
export function clampShare(share: number, layoutWidth?: number): number {
  if (!Number.isFinite(share)) {
    return DEFAULT_SHARE;
  }
  const min =
    layoutWidth && layoutWidth > 0
      ? Math.min(Math.max(MIN_SHARE, MIN_WIDTH_PX / layoutWidth), MAX_SHARE)
      : MIN_SHARE;
  return Math.min(MAX_SHARE, Math.max(min, share));
}

// Значение из хранилища: при первом визите или мусоре — как у LiveKit.
export function parseShare(raw: string | null): number {
  if (raw === null || raw.trim() === '') {
    return DEFAULT_SHARE;
  }
  return clampShare(Number(raw));
}

export function loadCarouselShare(): number {
  try {
    return parseShare(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    // приватный режим: ширина живёт до перезагрузки страницы
    return DEFAULT_SHARE;
  }
}

export function saveCarouselShare(share: number): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, share.toFixed(3));
  } catch {
    // см. выше
  }
}
