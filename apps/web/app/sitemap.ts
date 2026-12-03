import type { MetadataRoute } from 'next';

import { posts } from '../src/blog/posts';

/** lastModified 는 게시일 — velog `updated` 는 내보내기 시각이라 내용 변경을 뜻하지 않는다 */
const SITE = 'https://buddle.it.kr';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const list = await posts.list();
  return [
    { url: SITE, changeFrequency: 'monthly', priority: 1 },
    { url: `${SITE}/blog`, changeFrequency: 'weekly', priority: 0.8, lastModified: list[0]?.date },
    { url: `${SITE}/calendar`, changeFrequency: 'weekly', priority: 0.5 },
    ...list.map((p) => ({ url: `${SITE}/blog/${encodeURIComponent(p.slug)}`, lastModified: p.date, priority: 0.6 })),
  ];
}
