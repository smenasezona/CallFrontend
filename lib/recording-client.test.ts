import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestRecordingStart, requestRecordingStop } from './recording-client';

afterEach(() => {
  vi.unstubAllGlobals();
});

function ok(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('recording client', () => {
  it('ходит в роуты записи с токеном участника', async () => {
    // Новый Response на каждый вызов: тело читается один раз.
    const fetchMock = vi.fn().mockImplementation(() => ok({ enabled: true, recording: null }));
    vi.stubGlobal('fetch', fetchMock);

    await requestRecordingStart('abc-defg-hjk', 'jwt');
    await requestRecordingStop('abc-defg-hjk', 'jwt');

    const calls = fetchMock.mock.calls as [string, RequestInit][];
    expect(calls.map(([url]) => url)).toEqual(Array(2).fill('/api/rooms/abc-defg-hjk/recording'));
    expect(calls.map(([, init]) => init.method)).toEqual(['POST', 'DELETE']);
    for (const [, init] of calls) {
      expect((init.headers as Record<string, string>).authorization).toBe('Bearer jwt');
      expect(init.cache).toBe('no-store');
    }
  });
});
