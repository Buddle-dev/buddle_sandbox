import type { MetadataRoute } from 'next';

/** /write(글쓰기, 소유자 전용)와 /api 는 색인하지 않는다 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/write', '/api/'] },
    sitemap: 'https://buddle.it.kr/sitemap.xml',
  };
}
