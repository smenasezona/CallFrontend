import { getTranslations } from './i18n';

const t = getTranslations('Api');

/**
 * Текст ошибки для ответа без JSON-тела. 503 и 429 приходят от ingress-nginx: сработал
 * лимит запросов к /api или поды перезапускаются, в обоих случаях помогает подождать.
 */
export function httpErrorMessage(status: number): string {
  if (status === 429 || status === 503) {
    return t('tooManyRequests');
  }
  return `HTTP ${status}`;
}

/** Текст любой пойманной ошибки для показа пользователю или в лог. */
export function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Запрос к своему /api. Успех: JSON-тело. Ошибка: Error с сообщением на русском,
 * из тела ответа ({message}) или по статусу, если тела нет (лимит на ingress, 502 и т. п.).
 */
export async function apiFetch<T>(input: string, init?: RequestInit): Promise<T> {
  const res = await fetch(input, { cache: 'no-store', ...init });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { message?: unknown };
    throw new Error(typeof body.message === 'string' ? body.message : httpErrorMessage(res.status));
  }
  return (await res.json()) as T;
}

/** POST с JSON-телом (или без тела) к своему /api, см. apiFetch. */
export function apiPost<T>(input: string, body?: unknown): Promise<T> {
  return apiFetch<T>(input, {
    method: 'POST',
    ...(body === undefined
      ? {}
      : { headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  });
}
