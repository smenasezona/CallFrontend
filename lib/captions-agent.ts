// Агент субтитров (воркер captions из CallManagerService) входит в комнату обычным, не скрытым
// участником LiveKit с kind AGENT и атрибутом mymeet.role = captions. По нему все участники
// узнают «субтитры включены» так же, как о записи по room.isRecording: без опроса сервиса.
// Плитки, счётчик участников, звук входа и страница записи его не показывают.

export const ROLE_ATTRIBUTE = 'mymeet.role';
export const CAPTIONS_ROLE = 'captions';
/**
 * Здоровье распознавания, его агент держит в своём атрибуте: connecting (ещё ничего), ok
 * (сервер STT принял сессию или прислал текст), error (сервер не отвечает, воркер
 * переподключается). Без атрибута считаем connecting: старый воркер его не ставит.
 */
export const STATE_ATTRIBUTE = 'mymeet.captions.state';

export type CaptionsState = 'connecting' | 'ok' | 'error';

/** Участник это агент субтитров: по атрибуту, который воркер ставит при входе. */
export function isCaptionsAgent(attributes: Record<string, string> | undefined): boolean {
  return attributes?.[ROLE_ATTRIBUTE] === CAPTIONS_ROLE;
}

export function captionsState(attributes: Record<string, string> | undefined): CaptionsState {
  const value = attributes?.[STATE_ATTRIBUTE];
  return value === 'ok' || value === 'error' ? value : 'connecting';
}

/**
 * Состояние по всем агентам субтитров в комнате: обычно он один, но при перезапуске воркера
 * старый ещё выходит, а новый уже вошёл. Лучшее из состояний: хоть у одного ok → ok, иначе
 * хоть у одного connecting → connecting (новый подключается), иначе error.
 */
export function bestCaptionsState(states: readonly CaptionsState[]): CaptionsState {
  if (states.includes('ok')) {
    return 'ok';
  }
  return states.includes('connecting') || states.length === 0 ? 'connecting' : 'error';
}
