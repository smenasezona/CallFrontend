import { afterEach, describe, expect, it, vi } from 'vitest';
import { displayLink, publicOrigin, roomLink } from './links';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('publicOrigin', () => {
  it('APP_URL важнее заголовков, хвостовые слэши срезаются', () => {
    vi.stubEnv('APP_URL', 'https://call.mymeet.ai/');
    expect(publicOrigin(new Headers({ host: 'localhost:3001' }))).toBe('https://call.mymeet.ai');
  });

  it('за прокси берёт x-forwarded-proto и x-forwarded-host', () => {
    vi.stubEnv('APP_URL', '');
    const headers = new Headers({
      host: '10.0.0.5:3001',
      'x-forwarded-host': 'call-test.mymeet.ai',
      'x-forwarded-proto': 'https',
    });
    expect(publicOrigin(headers)).toBe('https://call-test.mymeet.ai');
  });

  it('без прокси берёт host по http, без host отдаёт локальный адрес', () => {
    vi.stubEnv('APP_URL', '');
    expect(publicOrigin(new Headers({ host: 'localhost:3001' }))).toBe('http://localhost:3001');
    expect(publicOrigin(new Headers())).toBe('http://localhost:3001');
  });

  it('из списка через запятую берёт первое значение', () => {
    vi.stubEnv('APP_URL', '');
    const headers = new Headers({
      'x-forwarded-host': 'call.mymeet.ai, proxy.internal',
      'x-forwarded-proto': 'https, http',
    });
    expect(publicOrigin(headers)).toBe('https://call.mymeet.ai');
  });
});

describe('roomLink, displayLink', () => {
  it('собирает ссылку и показывает её без схемы', () => {
    vi.stubEnv('APP_URL', 'https://call.mymeet.ai');
    const link = roomLink(new Headers(), 'abc-defg-hij');
    expect(link).toBe('https://call.mymeet.ai/abc-defg-hij');
    expect(displayLink(link)).toBe('call.mymeet.ai/abc-defg-hij');
    expect(displayLink('http://localhost:3001/abc-defg-hij')).toBe('localhost:3001/abc-defg-hij');
  });
});
