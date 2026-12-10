import { describe, expect, it } from 'vitest';
import { readyToStart, recorderToken, START_SETTLE_MS, START_TIMEOUT_MS } from './recorder';

const INTERNAL = 'ws://livekit-livekit-server.livekit.svc.cluster.local:80';

describe('recorderToken', () => {
  it('берёт токен из параметров, которые дописывает egress, url и layout не нужны', () => {
    expect(recorderToken({ layout: 'speaker', token: 'jwt', url: INTERNAL })).toBe('jwt');
    expect(recorderToken({ token: 'jwt' })).toBe('jwt');
  });

  it('без токена страница не для записи', () => {
    expect(recorderToken({})).toBeNull();
    expect(recorderToken({ url: INTERNAL })).toBeNull();
    expect(recorderToken({ token: '' })).toBeNull();
    expect(recorderToken({ token: '  ' })).toBeNull();
  });

  it('из повторённого параметра берёт первый', () => {
    expect(recorderToken({ token: ['jwt', 'other'] })).toBe('jwt');
    expect(recorderToken({ token: [] })).toBeNull();
  });
});

describe('readyToStart', () => {
  it('даёт комнате время собраться', () => {
    expect(readyToStart(START_SETTLE_MS - 1, [])).toBe(false);
  });

  it('в комнате без видео начинает сразу после паузы', () => {
    expect(readyToStart(START_SETTLE_MS, [])).toBe(true);
  });

  it('ждёт первый кадр видео, но не дольше таймаута', () => {
    const videos = [{ ready: true }, { ready: false }];
    expect(readyToStart(START_SETTLE_MS, videos)).toBe(false);
    expect(readyToStart(START_SETTLE_MS, [{ ready: true }, { ready: true }])).toBe(true);
    expect(readyToStart(START_TIMEOUT_MS, videos)).toBe(true);
  });
});
