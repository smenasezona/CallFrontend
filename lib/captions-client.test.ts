import { afterEach, describe, expect, it, vi } from 'vitest';
import { requestCaptionsStart, requestCaptionsStop } from './captions-client';

afterEach(() => {
  vi.unstubAllGlobals();
});

function ok(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

describe('captions client', () => {
  it('ходит в роуты субтитров с токеном участника', async () => {
    const dispatch = {
      dispatch_id: 'AD_1',
      room_id: 'abc-defg-hjk',
      agent_name: 'captions',
      metadata: '',
      jobs: [],
      created_at: null,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(ok(dispatch))
      .mockResolvedValueOnce(ok({ stopped: true, captions: dispatch }));
    vi.stubGlobal('fetch', fetchMock);

    await requestCaptionsStart('abc-defg-hjk', 'jwt');
    await requestCaptionsStop('abc-defg-hjk', 'jwt');

    const calls = fetchMock.mock.calls as [string, RequestInit][];
    expect(calls.map(([url]) => url)).toEqual(Array(2).fill('/api/rooms/abc-defg-hjk/captions'));
    expect(calls.map(([, init]) => init.method)).toEqual(['POST', 'DELETE']);
    for (const [, init] of calls) {
      expect((init.headers as Record<string, string>).authorization).toBe('Bearer jwt');
      expect(init.cache).toBe('no-store'); // это ставит apiFetch, проверяем цепочку целиком
    }
  });
});
