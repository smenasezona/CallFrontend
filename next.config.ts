import type { NextConfig } from 'next';
import { LINK_PREVIEW_BOT_PATTERN } from './lib/link-preview-bots';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  output: 'standalone',
  poweredByHeader: false,
  // noindex на всех ответах, включая API и статику, куда meta robots не попадает. Ботам превью
  // ссылок заголовок не отдаём: Telegram по noindex превью не строит, см. lib/link-preview-bots.ts.
  // value в missing сверяется как регулярка со всем заголовком, в обёртке ^…$:
  // https://nextjs.org/docs/app/api-reference/config/next-config-js/headers#header-cookie-and-query-matching
  // (обёртка не в доке, а в matchHas из next/dist/shared/lib/router/utils/prepare-destination.js,
  // при обновлении Next проверить и её, тест на это в lib/link-preview-bots.test.ts).
  async headers() {
    return [
      {
        source: '/:path*',
        missing: [{ type: 'header', key: 'user-agent', value: LINK_PREVIEW_BOT_PATTERN }],
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
};

export default nextConfig;
