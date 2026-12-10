import type { Metadata } from 'next';
import RecorderClient from '../../components/RecorderClient';
import { getTranslations } from '../../lib/i18n';
import { livekitWsUrl } from '../../lib/livekit';
import { recorderToken, type SearchParams } from '../../lib/recorder';

export const dynamic = 'force-dynamic';

const meta = getTranslations('Meta');
const t = getTranslations('Recorder');

// Chrome у egress запущен с английской локалью и на русской странице (lang="ru" в
// app/layout.tsx) сам открывает окно Google Translate, а egress снимает экран целиком, и это
// окно попадало в composite.mp4. Мета google=notranslate отключает предложение перевода.
export const metadata: Metadata = {
  title: meta('pageTitle', { page: meta('recording') }),
  other: { google: 'notranslate' },
};

// Страница записи: её открывает Chrome egress LiveKit, а не человек (lib/recorder.ts). Адрес
// задаётся в call-recorder-service (RECORDING_TEMPLATE_URL). Ошибку параметров отдаём уже в
// HTML: egress читает div.error сразу после загрузки и завершает запись с этим текстом, а не
// ждёт START_RECORDING, которого не будет.
export default async function RecorderPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const token = recorderToken(await searchParams);
  if (!token) {
    return <div className="error">{t('error', { reason: t('noToken') })}</div>;
  }
  let serverUrl: string;
  try {
    serverUrl = livekitWsUrl();
  } catch {
    return <div className="error">{t('error', { reason: t('noServer') })}</div>;
  }
  return <RecorderClient serverUrl={serverUrl} token={token} />;
}
