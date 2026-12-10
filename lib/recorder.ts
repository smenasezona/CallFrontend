/**
 * Страница записи для egress LiveKit (app/recorder). Egress открывает её в своём Chrome вместо
 * стандартной (customBaseUrl в запросе RoomComposite, его задаёт call-recorder-service),
 * дописывает к адресу ?layout=…&url=…&token=… и записывает окно. Протокол из двух строк в
 * консоли: START_RECORDING, когда страница готова к записи, и END_RECORDING, когда писать
 * больше нечего. Официальный @livekit/egress-sdk делает ровно это, зависимость ради двух
 * console.log не тянем.
 *
 * Из параметров нужен только token: скрытый участник egress без права публиковать. url это
 * адрес LiveKit, каким его знает egress, то есть внутренний ws:// его кластера: со страницы,
 * открытой по https, Chrome такое соединение не откроет (mixed content). Поэтому страница
 * подключается к публичному адресу LiveKit приложения (LIVEKIT_WS_URL), как браузеры
 * участников. layout тоже не читаем: раскладка одна, как в звонке.
 */
export const START_RECORDING = 'START_RECORDING';
export const END_RECORDING = 'END_RECORDING';

export type SearchParams = Record<string, string | string[] | undefined>;

/** Токен egress из строки запроса страницы; null, если его нет. */
export function recorderToken(query: SearchParams): string | null {
  const value = query.token;
  const token = Array.isArray(value) ? value[0] : value;
  return token?.trim() || null;
}

/** Сколько ждать после подключения, прежде чем начинать: за это время приходят участники и дорожки. */
export const START_SETTLE_MS = 500;
/** Дольше этого первый кадр камер не ждём: запись без картинки хуже записи с опозданием камеры. */
export const START_TIMEOUT_MS = 3000;

/**
 * Пора ли начинать запись. Стандартная страница egress ждёт первую подписанную дорожку и в
 * комнате, где все без микрофона и камеры, не начинает никогда (запись обрывается со «Start
 * signal not received»). Здесь плитки участников рисуются и без дорожек, поэтому ждём только
 * первый кадр уже видимых видео, и то недолго.
 */
export function readyToStart(sinceConnectedMs: number, videos: { ready: boolean }[]): boolean {
  if (sinceConnectedMs < START_SETTLE_MS) {
    return false;
  }
  return sinceConnectedMs >= START_TIMEOUT_MS || videos.every((video) => video.ready);
}
