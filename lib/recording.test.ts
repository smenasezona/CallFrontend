import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CallRecorderServiceError,
  currentRecording,
  recordingEnabled,
  startRecording,
  stopRecording,
} from './recording';

function respond(status: number, body: string | null) {
  return new Response(body, {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

describe('recordingEnabled', () => {
  const saved = { ...process.env };
  afterEach(() => {
    process.env = { ...saved };
  });

  it('требует адрес, логин и пароль', () => {
    process.env.CALL_RECORDER_URL = 'http://recorder';
    process.env.CALL_RECORDER_LOGIN = 'call';
    delete process.env.CALL_RECORDER_PASSWORD;
    expect(recordingEnabled()).toBe(false);
    process.env.CALL_RECORDER_PASSWORD = 'secret';
    expect(recordingEnabled()).toBe(true);
  });
});

describe('call-recorder-service client', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.CALL_RECORDER_URL = 'http://recorder/';
    process.env.CALL_RECORDER_LOGIN = 'call';
    process.env.CALL_RECORDER_PASSWORD = 'secret';
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    process.env = { ...saved };
  });

  it('ходит с Basic auth, а content-type ставит только при теле', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(respond(201, '{"recording_id":"EG_1"}'))
      .mockResolvedValueOnce(respond(200, '{"stopped":true,"recording":null}'))
      .mockResolvedValueOnce(respond(200, '{"recording":null}'));
    vi.stubGlobal('fetch', fetchMock);

    await startRecording('abc-defg-hjk', { identity: 'g_1', name: 'Анна' });
    await stopRecording('abc-defg-hjk');
    await expect(currentRecording('abc-defg-hjk')).resolves.toBeNull();

    const calls = fetchMock.mock.calls as [string, RequestInit][];
    expect(calls.map(([url]) => url)).toEqual([
      'http://recorder/rooms/abc-defg-hjk/recording/start',
      'http://recorder/rooms/abc-defg-hjk/recording/stop',
      'http://recorder/rooms/abc-defg-hjk/recording',
    ]);
    const headers = calls.map(([, init]) => init.headers as Record<string, string>);
    expect(headers[0].authorization).toBe(`Basic ${Buffer.from('call:secret').toString('base64')}`);
    expect(headers[0]['content-type']).toBe('application/json');
    expect(headers[1]['content-type']).toBeUndefined();
    expect(headers[2]['content-type']).toBeUndefined();
    expect(JSON.parse(calls[0][1].body as string)).toEqual({
      requested_by: { identity: 'g_1', name: 'Анна' },
    });
  });

  it('переводит статус и сообщение сервиса в CallRecorderServiceError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(respond(409, '{"message":"Recording is already in progress"}')),
    );
    await expect(stopRecording('abc-defg-hjk')).rejects.toMatchObject({
      status: 409,
      message: 'Recording is already in progress',
    });
  });

  it('не падает на null и пустом теле', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(404, 'null')));
    await expect(stopRecording('abc-defg-hjk')).rejects.toMatchObject({
      status: 404,
      message: 'HTTP 404',
    });
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(200, 'null')));
    await expect(stopRecording('abc-defg-hjk')).rejects.toBeInstanceOf(CallRecorderServiceError);
  });

  it('сетевую ошибку и таймаут отдаёт как 502', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('ECONNREFUSED')));
    await expect(stopRecording('abc-defg-hjk')).rejects.toMatchObject({ status: 502 });
  });
});
