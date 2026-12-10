import { loadUserChoices, saveUserChoices, type LocalUserChoices } from '@livekit/components-core';
import { getBrowser, supportsAudioOutputSelection } from 'livekit-client';

// Выбранные устройства переживают перезагрузку и следующий звонок. Микрофон и камера
// (вместе с их включённостью и именем) лежат в lk-user-choices: его читает и пишет
// usePersistentUserChoices на pre-join, а смену устройства в звонке дописываем туда же.
// Динамиков в LocalUserChoices нет, для них свой ключ рядом.

// Выбор пользователя перед входом: LiveKit-овские поля плюс динамики, которых
// в LocalUserChoices нет.
export type MeetChoices = LocalUserChoices & { audioOutputDeviceId: string };

const OUTPUT_KEY = 'meet-audio-output';

// Выбор динамиков работает через setSinkId. В Safari и на iOS LiveKit переключение
// всё равно игнорирует, поэтому там раздел не показываем.
export function canSelectAudioOutput(): boolean {
  if (typeof window === 'undefined' || !supportsAudioOutputSelection()) return false;
  const browser = getBrowser();
  return browser?.name !== 'Safari' && browser?.os !== 'iOS';
}

export function loadAudioOutput(): string {
  try {
    return window.localStorage.getItem(OUTPUT_KEY) ?? '';
  } catch {
    // приватный режим: выбор живёт до перезагрузки страницы
    return '';
  }
}

export function saveAudioOutput(deviceId: string): void {
  try {
    window.localStorage.setItem(OUTPUT_KEY, deviceId);
  } catch {
    // см. выше
  }
}

// Смена микрофона или камеры в звонке (AudioDeviceMenu, Controls): остальные поля
// lk-user-choices не трогаем. LiveKit отдаёт id устройства из того же списка, что и на
// pre-join. Если localStorage недоступен, LiveKit пишет ошибку в консоль, а выбор живёт
// до перезагрузки страницы.
export function saveAudioInput(deviceId: string): void {
  saveUserChoices({ ...loadUserChoices(), audioDeviceId: deviceId });
}

export function saveVideoInput(deviceId: string): void {
  saveUserChoices({ ...loadUserChoices(), videoDeviceId: deviceId });
}
