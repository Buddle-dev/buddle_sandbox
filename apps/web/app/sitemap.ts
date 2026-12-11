import type { MetadataRoute } from 'next';

import { posts } from '../src/blog/posts';
import { SITE, absolute, postModified, postPath } from '../src/seo/site';

/** 홈은 canonical 과 같게 끝 슬래시 없이. lastModified — velog 글은 게시일(`updated` 는 내보내기 시각이라 내용 변경을 뜻하지 않는다) */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const list = await posts.list();
  return [
    { url: SITE.url, changeFrequency: 'monthly', priority: 1 },
    { url: absolute('/blog'), changeFrequency: 'weekly', priority: 0.8, lastModified: list[0]?.date },
    { url: absolute('/calendar'), changeFrequency: 'weekly', priority: 0.5 },
    ...list.map((p) => ({
      url: absolute(postPath(p.slug)),
      lastModified: postModified(p),
      changeFrequency: 'yearly' as const,
      priority: 0.6,
      ...(p.thumbnail ? { images: [absolute(p.thumbnail)] } : {}),
    })),
  ];
}
