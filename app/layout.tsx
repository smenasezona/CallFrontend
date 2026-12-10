import type { Metadata } from 'next';
import { headers } from 'next/headers';
// Шрифт из npm-пакета, а не с Google Fonts: у раннера сборки нет выхода в интернет,
// и next/font/google падал на fetch во время next build.
// Сборка с осью opsz: на крупном кегле Inter сам переходит в начертание Display.
import '@fontsource-variable/inter/opsz.css';
import '@livekit/components-styles';
import './globals.css';
import Mascot from '../components/Mascot';
import { getTranslations, LOCALE } from '../lib/i18n';
import { isLinkPreviewBot } from '../lib/link-preview-bots';
import { publicOrigin } from '../lib/links';
import { openGraph } from '../lib/metadata';

const t = getTranslations('Meta');

// Адрес картинки превью (lib/metadata.ts) должен быть абсолютным, поэтому metadataBase
// берётся из APP_URL или адреса запроса, как у ссылок на встречу.
export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  return {
    metadataBase: new URL(publicOrigin(requestHeaders)),
    title: t('pageTitle', { page: t('meeting') }),
    description: t('description'),
    openGraph: openGraph(t('ogTitle'), t('description')),
    twitter: { card: 'summary_large_image' },
    // Ссылка на встречу и есть её секрет: сайт целиком закрыт от поисковиков, вместе с
    // robots.txt (app/robots.ts) и заголовком X-Robots-Tag (next.config.ts). Ботам превью
    // noindex не отдаём: Telegram по нему превью не строит, см. lib/link-preview-bots.ts.
    robots: isLinkPreviewBot(requestHeaders.get('user-agent'))
      ? undefined
      : { index: false, follow: false },
  };
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={LOCALE}>
      <body className="font-sans">
        {children}
        <Mascot />
      </body>
    </html>
  );
}
