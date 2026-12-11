import type { PostMeta } from '../blog/types';
import { SITE, absolute, postPath } from './site';

/** XML 1.0 에서 쓸 수 없는 제어 문자(탭 · 줄바꿈 제외)를 지우고 특수문자를 이스케이프 */
const esc = (s: string) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** RSS 2.0 — 네이버 서치어드바이저 · 피드 리더 · AI 수집기가 새 글을 찾는 통로. 최신순 목록을 받는다 */
export function buildRss(list: readonly PostMeta[]): string {
  const items = list
    .map((p) => {
      const url = esc(absolute(postPath(p.slug)));
      const categories = [p.category, ...p.tags].map((c) => `<category>${esc(c)}</category>`).join('');
      return [
        '<item>',
        `<title>${esc(p.title)}</title>`,
        `<link>${url}</link>`,
        `<guid isPermaLink="true">${url}</guid>`,
        `<pubDate>${new Date(p.date).toUTCString()}</pubDate>`,
        `<description>${esc(p.excerpt)}</description>`,
        `<dc:creator>${esc(SITE.author)}</dc:creator>`,
        categories,
        '</item>',
      ].join('');
    })
    .join('\n');

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">',
    '<channel>',
    `<title>${esc(SITE.blogTitle)}</title>`,
    `<link>${absolute('/blog')}</link>`,
    `<description>${esc(SITE.blogDescription)}</description>`,
    '<language>ko</language>',
    list[0] ? `<lastBuildDate>${new Date(list[0].date).toUTCString()}</lastBuildDate>` : '',
    `<atom:link href="${SITE.url}/rss.xml" rel="self" type="application/rss+xml"/>`,
    items,
    '</channel>',
    '</rss>',
  ].join('\n');
}
