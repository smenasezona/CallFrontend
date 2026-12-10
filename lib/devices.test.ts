import { setLogLevel } from '@livekit/components-core';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { saveAudioInput, saveVideoInput } from './devices';

const KEY = 'lk-user-choices';

// В node нет localStorage: на время теста подставляем хранилище в памяти.
function memoryStorage(): Storage {
  const items = new Map<string, string>();
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, String(value)),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
    key: (index) => [...items.keys()][index] ?? null,
    get length() {
      return items.size;
    },
  };
}

const stored = () => JSON.parse(localStorage.getItem(KEY) ?? 'null');

describe('saveAudioInput / saveVideoInput', () => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  beforeEach(() => {
    // Без сохранённого выбора LiveKit предупреждает в консоль: в тесте это шум.
    setLogLevel('silent');
    Object.defineProperty(globalThis, 'localStorage', {
      value: memoryStorage(),
      configurable: true,
      writable: true,
    });
  });

  afterEach(() => {
    if (original) {
      Object.defineProperty(globalThis, 'localStorage', original);
    } else {
      delete (globalThis as { localStorage?: Storage }).localStorage;
    }
  });

  it('меняет микрофон, остальной выбор с pre-join не трогает', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({
        username: 'Мария',
        audioEnabled: false,
        videoEnabled: true,
        audioDeviceId: 'mic-1',
        videoDeviceId: 'cam-1',
      }),
    );
    saveAudioInput('mic-2');
    expect(stored()).toMatchObject({
      username: 'Мария',
      audioEnabled: false,
      videoEnabled: true,
      audioDeviceId: 'mic-2',
      videoDeviceId: 'cam-1',
    });
  });

  it('меняет камеру, микрофон не трогает', () => {
    localStorage.setItem(
      KEY,
      JSON.stringify({ username: 'Мария', audioDeviceId: 'mic-1', videoDeviceId: 'cam-1' }),
    );
    saveVideoInput('cam-2');
    expect(stored()).toMatchObject({
      username: 'Мария',
      audioDeviceId: 'mic-1',
      videoDeviceId: 'cam-2',
    });
  });

  // toMatchObject, а не toEqual: новое поле в умолчаниях LiveKit тест не ломает
  it('без сохранённого выбора дописывает устройство к умолчаниям LiveKit', () => {
    saveAudioInput('mic-2');
    expect(stored()).toMatchObject({
      audioEnabled: true,
      videoEnabled: true,
      audioDeviceId: 'mic-2',
      videoDeviceId: 'default',
    });
  });
});
