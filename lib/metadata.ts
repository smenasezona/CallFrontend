import type { Metadata } from 'next';
import { getTranslations, OG_LOCALE } from './i18n';

const t = getTranslations('Meta');

// Теги превью ссылки для Telegram, WhatsApp, Slack и т. п. Картинка public/og-image.png
// рисуется scripts/og-image.mjs. openGraph страницы не сливается с layout, а заменяет его
// целиком, поэтому картинку и остальное каждая страница берёт отсюда.
export function openGraph(title: string, description: string): Metadata['openGraph'] {
  return {
    siteName: 'mymeet.ai',
    title,
    description,
    locale: OG_LOCALE,
    type: 'website',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: t('ogImageAlt'),
      },
    ],
  };
}
