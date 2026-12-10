import type { MetadataRoute } from 'next';
import { LINK_PREVIEW_BOTS } from '../lib/link-preview-bots';

// Поисковикам ничего не обходить: ссылка на встречу и есть её секрет, см. также noindex в
// app/layout.tsx и next.config.ts. Боты превью ссылок разрешены: Slack, X и LinkedIn соблюдают
// robots.txt, и общий запрет оставил бы ссылку на встречу без превью.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      { userAgent: LINK_PREVIEW_BOTS, allow: '/' },
      { userAgent: '*', disallow: '/' },
    ],
  };
}
