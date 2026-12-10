import { AccessToken } from 'livekit-server-sdk';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { verifySession } from './session-token';

const KEY = 'devkey';
const SECRET = 'devsecretdevsecretdevsecretdevsecret';

async function tokenFor(room: string, identity = 'g_1', name = 'Анна'): Promise<string> {
  const at = new AccessToken(KEY, SECRET, { identity, name, ttl: 60 });
  at.addGrant({ room, roomJoin: true, canPublish: true, canSubscribe: true });
  return at.toJwt();
}

describe('verifySession', () => {
  const saved = { ...process.env };
  beforeEach(() => {
    process.env.LIVEKIT_API_KEY = KEY;
    process.env.LIVEKIT_API_SECRET = SECRET;
  });
  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...saved };
  });

  it('принимает токен участника этой комнаты', async () => {
    const auth = `Bearer ${await tokenFor('abc-defg-hjk')}`;
    await expect(verifySession(auth, 'abc-defg-hjk')).resolves.toEqual({
      identity: 'g_1',
      name: 'Анна',
    });
  });

  it('отклоняет токен другой комнаты, чужой ключ и мусор', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    await expect(
      verifySession(`Bearer ${await tokenFor('zzz-zzzz-zzz')}`, 'abc-defg-hjk'),
    ).resolves.toBeNull();
    const foreign = new AccessToken(KEY, 'another-secret-another-secret-xx', { identity: 'g_2' });
    foreign.addGrant({ room: 'abc-defg-hjk', roomJoin: true });
    await expect(
      verifySession(`Bearer ${await foreign.toJwt()}`, 'abc-defg-hjk'),
    ).resolves.toBeNull();
    await expect(verifySession('Bearer not-a-jwt', 'abc-defg-hjk')).resolves.toBeNull();
    await expect(verifySession(null, 'abc-defg-hjk')).resolves.toBeNull();
    await expect(verifySession('Basic abc', 'abc-defg-hjk')).resolves.toBeNull();
    // Чужая подпись и мусор это штатные отказы: warn с причиной, не error.
    expect(warn).toHaveBeenCalledTimes(2);
    expect(error).not.toHaveBeenCalled();
  });

  it('отказывает всем, если ключ LiveKit не задан', async () => {
    const auth = `Bearer ${await tokenFor('abc-defg-hjk')}`;
    delete process.env.LIVEKIT_API_SECRET;
    await expect(verifySession(auth, 'abc-defg-hjk')).resolves.toBeNull();
    process.env.LIVEKIT_API_SECRET = SECRET;
    process.env.LIVEKIT_API_KEY = '';
    await expect(verifySession(auth, 'abc-defg-hjk')).resolves.toBeNull();
  });

  it('подставляет identity вместо пустого имени', async () => {
    const at = new AccessToken(KEY, SECRET, { identity: 'g_3', ttl: 60 });
    at.addGrant({ room: 'abc-defg-hjk', roomJoin: true });
    await expect(verifySession(`Bearer ${await at.toJwt()}`, 'abc-defg-hjk')).resolves.toEqual({
      identity: 'g_3',
      name: 'g_3',
    });
  });
});
