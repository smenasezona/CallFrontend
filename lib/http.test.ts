import { afterEach, describe, expect, it, vi } from 'vitest';
import { apiFetch, apiPost, errorMessage, httpErrorMessage } from './http';

function respond(status: number, body: string, contentType = 'application/json') {
  return new Response(body, { status, headers: { 'content-type': contentType } });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('httpErrorMessage, errorMessage', () => {
  it('429 и 503 от ingress объясняются по-русски, остальное по статусу', () => {
    expect(httpErrorMessage(429)).toMatch(/Слишком много запросов/);
    expect(httpErrorMessage(503)).toMatch(/Слишком много запросов/);
    expect(httpErrorMessage(502)).toBe('HTTP 502');
    expect(errorMessage(new Error('boom'))).toBe('boom');
    expect(errorMessage('plain')).toBe('plain');
  });
});

describe('apiFetch', () => {
  it('возвращает JSON при успехе', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(200, '{"room_id":"abc-defg-hij"}')));
    await expect(apiFetch<{ room_id: string }>('/api/rooms/abc-defg-hij')).resolves.toEqual({
      room_id: 'abc-defg-hij',
    });
  });

  it('берёт сообщение об ошибке из тела ответа', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(409, '{"message":"Комната полна"}')));
    await expect(apiFetch('/api/x')).rejects.toThrow('Комната полна');
  });

  it('без JSON-тела объясняет статус', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(503, '<html>', 'text/html')));
    await expect(apiFetch('/api/x')).rejects.toThrow(/Слишком много запросов/);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond(500, '{"error":1}')));
    await expect(apiFetch('/api/x')).rejects.toThrow('HTTP 500');
  });
});

describe('apiPost', () => {
  it('шлёт JSON с content-type, без тела только method', async () => {
    const fetchMock = vi.fn().mockImplementation(() => Promise.resolve(respond(200, '{}')));
    vi.stubGlobal('fetch', fetchMock);
    await apiPost('/api/rooms/abc-defg-hij/token', { name: 'Мария' });
    await apiPost('/api/rooms');
    const [, withBody] = fetchMock.mock.calls[0] as [string, RequestInit];
    const [, noBody] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(withBody.method).toBe('POST');
    expect(withBody.headers).toEqual({ 'content-type': 'application/json' });
    expect(withBody.body).toBe('{"name":"Мария"}');
    expect(noBody.method).toBe('POST');
    expect(noBody.body).toBeUndefined();
  });
});
