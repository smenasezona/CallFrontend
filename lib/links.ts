const DEV_ORIGIN = 'http://localhost:3001';

/**
 * Публичный адрес приложения для ссылок на встречу. В проде задан APP_URL
 * (https://call.mymeet.ai). Без него берётся адрес из заголовков запроса: за прокси
 * x-forwarded-proto и x-forwarded-host, иначе host; локально это http://localhost:3001.
 */
export function publicOrigin(headers: Headers): string {
  const configured = process.env.APP_URL?.replace(/\/+$/, '');
  if (configured) {
    return configured;
  }
  const host = (headers.get('x-forwarded-host') ?? headers.get('host'))?.split(',')[0].trim();
  if (!host) {
    return DEV_ORIGIN;
  }
  const proto = headers.get('x-forwarded-proto')?.split(',')[0].trim() || 'http';
  return `${proto}://${host}`;
}

export function roomLink(headers: Headers, roomId: string): string {
  return `${publicOrigin(headers)}/${roomId}`;
}

/** Ссылка без схемы для показа в интерфейсе: call.mymeet.ai/xxx-xxxx-xxx */
export function displayLink(link: string): string {
  return link.replace(/^https?:\/\//, '');
}
