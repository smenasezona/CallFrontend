import { describe, expect, it } from 'vitest';
import { LINK_PREVIEW_BOTS, LINK_PREVIEW_BOT_PATTERN, isLinkPreviewBot } from './link-preview-bots';

// Настоящие User-Agent по одному на каждого бота из списка: бот без образца роняет тест.
const SAMPLES: Record<string, string> = {
  TelegramBot: 'TelegramBot (like TwitterBot)',
  WhatsApp: 'WhatsApp/2.23.20.0 A',
  facebookexternalhit: 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
  'Slackbot-LinkExpanding': 'Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)',
  Twitterbot: 'Twitterbot/1.0',
  LinkedInBot:
    'LinkedInBot/1.0 (compatible; Mozilla/5.0; Apache-HttpClient +http://www.linkedin.com)',
  Discordbot: 'Mozilla/5.0 (compatible; Discordbot/2.0; +https://discordapp.com)',
  vkShare: 'Mozilla/5.0 (compatible; vkShare; +http://vk.com/dev/Share)',
  SkypeUriPreview: 'Mozilla/5.0 (Windows NT 6.1; WOW64) SkypeUriPreview Preview/0.5',
};

describe('isLinkPreviewBot', () => {
  it.each(LINK_PREVIEW_BOTS)('узнаёт %s по его User-Agent', (bot) => {
    expect(SAMPLES[bot], `нет образца User-Agent для ${bot}`).toBeDefined();
    expect(isLinkPreviewBot(SAMPLES[bot])).toBe(true);
  });

  it('узнаёт iMessage: он представляется связкой facebookexternalhit и Twitterbot', () => {
    expect(
      isLinkPreviewBot(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_11_1) AppleWebKit/601.2.4 (KHTML, like Gecko) Version/9.0.1 Safari/601.2.4 facebookexternalhit/1.1 Facebot Twitterbot/1.0',
      ),
    ).toBe(true);
  });

  it('браузеры, поисковики, клиент Telegram и запросы без User-Agent ботами не считает', () => {
    expect(
      isLinkPreviewBot(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/130.0.0.0',
      ),
    ).toBe(false);
    expect(
      isLinkPreviewBot('Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'),
    ).toBe(false);
    expect(
      isLinkPreviewBot('Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)'),
    ).toBe(false);
    // приложение Telegram само ходит за favicon, превью строит не оно
    expect(isLinkPreviewBot('Telegram/35634 CFNetwork/3896.100.1.2.1 Darwin/27.0.0')).toBe(false);
    expect(isLinkPreviewBot(null)).toBe(false);
  });
});

describe('LINK_PREVIEW_BOT_PATTERN', () => {
  // Next в has/missing оборачивает value в ^…$ и сверяет со всем заголовком (matchHas в
  // next/dist/shared/lib/router/utils/prepare-destination.js). Без .* по краям имя бота
  // посреди User-Agent не совпало бы, и X-Robots-Tag уехал бы ботам: это и проверяем.
  it('в обёртке ^…$ совпадает с именем бота посреди User-Agent и только с ним', () => {
    const asNext = new RegExp(`^${LINK_PREVIEW_BOT_PATTERN}$`);
    expect(asNext.test(SAMPLES.Discordbot)).toBe(true);
    expect(asNext.test(SAMPLES.SkypeUriPreview)).toBe(true);
    expect(asNext.test('curl/8.7.1')).toBe(false);
    expect(asNext.test('')).toBe(false);
  });
});
