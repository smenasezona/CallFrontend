// Боты, которые строят превью ссылок в мессенджерах. Им сайт не закрываем: в robots.txt
// (app/robots.ts) они разрешены, потому что Slack и X соблюдают robots.txt, а noindex им не
// отдаём ни meta robots (app/layout.tsx), ни заголовком X-Robots-Tag (next.config.ts), потому
// что Telegram по noindex превью не строит и запоминает это за доменом. Поисковикам всё
// закрыто как прежде, в выдачу страница встречи не попадёт.
export const LINK_PREVIEW_BOTS = [
  'TelegramBot',
  'WhatsApp',
  'facebookexternalhit',
  'Slackbot-LinkExpanding',
  'Twitterbot',
  'LinkedInBot',
  'Discordbot',
  'vkShare',
  'SkypeUriPreview',
];

// Для `missing` в headers() next.config: Next оборачивает значение в ^…$ без флагов (matchHas
// в next/dist/shared/lib/router/utils/prepare-destination.js), поэтому .* по краям, а имена
// ботов в том регистре, в каком боты их шлют.
export const LINK_PREVIEW_BOT_PATTERN = `.*(${LINK_PREVIEW_BOTS.join('|')}).*`;

const PATTERN = new RegExp(`^${LINK_PREVIEW_BOT_PATTERN}$`);

export function isLinkPreviewBot(userAgent: string | null): boolean {
  return userAgent !== null && PATTERN.test(userAgent);
}
