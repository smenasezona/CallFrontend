import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { captionsEnabled, currentCaptions, startCaptions, stopCaptions } from './captions';

function respond(status: number, body: string) {
  return new Response(body, { status, headers: { 'content-type': 'application/json' } });
}

describe('captions', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.CALL_RECORDER_URL = 'http://recorder';
    process.env.CALL_RECORDER_LOGIN = 'call';
    process.env.CALL_RECORDER_PASSWORD = 'secret';
    delete process.env.CALL_CAPTIONS_DISABLED;
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    process.env = { ...saved };
  });

  it('доступны вместе с сервисом записи, пока не выключены CALL_CAPTIONS_DISABLED', () => {
    expect(captionsEnabled()).toBe(true);
    process.env.CALL_CAPTIONS_DISABLED = ''; // так Helm подставляет «включены»
    expect(captionsEnabled()).toBe(true);
    process.env.CALL_CAPTIONS_DISABLED = '1';
    expect(captionsEnabled()).toBe(false);
    delete process.env.CALL_CAPTIONS_DISABLED;
    delete process.env.CALL_RECORDER_URL;
    expect(captionsEnabled()).toBe(false);
  });

  it('ходит в роуты субтитров сервиса', async () => {
    const dispatch =
      '{"dispatch_id":"AD_1","room_id":"abc-defg-hjk","agent_name":"captions","metadata":"","jobs":[],"created_at":null}';
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respond(201, dispatch))
      .mockResolvedValueOnce(respond(200, `{"stopped":true,"captions":${dispatch}}`))
      .mockResolvedValueOnce(respond(200, '{"captions":null}'));
    vi.stubGlobal('fetch', fetchMock);

    await expect(startCaptions('abc-defg-hjk')).resolves.toMatchObject({ dispatch_id: 'AD_1' });
    await expect(stopCaptions('abc-defg-hjk')).resolves.toMatchObject({ stopped: true });
    await expect(currentCaptions('abc-defg-hjk')).resolves.toBeNull();

    const calls = fetchMock.mock.calls as [string, RequestInit][];
    expect(calls.map(([url, init]) => `${init.method ?? 'GET'} ${url}`)).toEqual([
      'POST http://recorder/rooms/abc-defg-hjk/captions/start',
      'POST http://recorder/rooms/abc-defg-hjk/captions/stop',
      'GET http://recorder/rooms/abc-defg-hjk/captions',
    ]);
    expect((calls[0][1].headers as Record<string, string>).authorization).toBe(
      `Basic ${Buffer.from('call:secret').toString('base64')}`,
    );
  });
});
