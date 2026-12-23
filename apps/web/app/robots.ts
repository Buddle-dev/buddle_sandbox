import type { MetadataRoute } from 'next';

import { SITE } from '../src/seo/site';

/**
 * 모든 크롤러(검색 엔진 · AI 답변 엔진 포함)에 공개. /write · /games · /login(소유자 전용)과 /api 만 막는다.
 * AI 수집기를 따로 막지 않는 건 의도다 — 프로필 · 블로그는 인용될수록 좋다(GEO).
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/write', '/games', '/login', '/api/'] },
    sitemap: `${SITE.url}/sitemap.xml`,
  };
}
