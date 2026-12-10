// Уровень звука для иконки микрофона. Громкость приходит из createAudioAnalyser
// (livekit-client): RMS спектра 0..1 в окне MIN_DECIBELS..MAX_DECIBELS.
// В этом окне шум комнаты не выше 0.1, обычная речь держится около 0.2..0.25,
// громкая доходит до 0.35 и выше.

// Окно анализатора, дБ. У livekit по умолчанию -100..-80: в нём любой шорох
// упирается в максимум, и иконка заливалась целиком от фонового шума.
export const MIN_DECIBELS = -70;
export const MAX_DECIBELS = -10;

// Ниже порога считаем тишиной, чтобы фоновый шум не подсвечивал иконку.
export const SILENCE = 0.1;
// Обычная речь заливает иконку примерно наполовину, до верха доходит только громкая.
export const GAIN = 4;

// Постоянные времени сглаживания, мс: уровень быстро догоняет голос
// и медленно спадает, поэтому заливка не дёргается между слогами.
export const ATTACK_MS = 60;
export const RELEASE_MS = 300;

// Громкость в долю заливки 0..1. От порога уровень растёт плавно, без скачка.
export function toLevel(volume: number): number {
  return Math.min(1, Math.max(0, (volume - SILENCE) * GAIN));
}

// Один шаг экспоненциального сглаживания за dt мс; не зависит от частоты кадров.
export function smoothLevel(prev: number, target: number, dt: number): number {
  const tau = target > prev ? ATTACK_MS : RELEASE_MS;
  return prev + (target - prev) * (1 - Math.exp(-dt / tau));
}
