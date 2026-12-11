import type { Metadata } from 'next';

import { SITE } from './site';

const OG_IMAGE = { url: SITE.ogImage, width: 1200, height: 630, alt: SITE.title };
const RSS = { 'application/rss+xml': [{ url: '/rss.xml', title: SITE.blogTitle }] };
const OG_BASE = { siteName: SITE.name, locale: SITE.locale };

/**
 * 페이지 메타 — canonical · Open Graph · 트위터 카드를 한 번에.
 * Next 는 하위 segment 의 openGraph · alternates 객체가 상위 것을 통째로 대체하므로(얕은 병합) siteName · locale · RSS 링크를 매번 넣는다.
 * 모든 페이지는 이걸로 자기 canonical 을 선언한다 — 루트는 canonical 을 내리지 않는다(빠뜨린 페이지가 홈의 중복이 되지 않게).
 */
export function pageMetadata({
  title,
  description,
  path,
  image,
  type = 'website',
  article,
  absoluteTitle = false,
}: {
  title: string;
  /** true 면 루트 제목 템플릿(%s · Buddle)을 붙이지 않는다 — 홈 */
  absoluteTitle?: boolean;
  description: string;
  path: string;
  /** 글 대표 이미지(사이트 상대 경로). 없으면 기본 OG 이미지 */
  image?: string | null;
  type?: 'website' | 'article';
  article?: { publishedTime: string; modifiedTime: string; tags: string[]; section: string };
}): Metadata {
  const images = image ? [image] : [OG_IMAGE];
  return {
    title: absoluteTitle ? { absolute: title } : title,
    description,
    alternates: { canonical: path, types: RSS },
    openGraph: {
      ...OG_BASE,
      url: path,
      title,
      description,
      images,
      ...(type === 'article' && article
        ? { type: 'article', publishedTime: article.publishedTime, modifiedTime: article.modifiedTime, tags: article.tags, section: article.section, authors: [SITE.author] }
        : { type: 'website' }),
    },
    twitter: { card: 'summary_large_image', title, description, images },
  };
}

type Env = Partial<Record<'GOOGLE_SITE_VERIFICATION' | 'NAVER_SITE_VERIFICATION' | 'BING_SITE_VERIFICATION', string | undefined>> & Record<string, string | undefined>;

/** 루트 레이아웃 메타. 검색 엔진 소유 확인 값은 Vercel env 로만 받는다(없으면 태그를 내지 않는다) */
export function siteMetadata(env: Env = process.env): Metadata {
  const other: Record<string, string> = {};
  if (env.NAVER_SITE_VERIFICATION) other['naver-site-verification'] = env.NAVER_SITE_VERIFICATION;
  if (env.BING_SITE_VERIFICATION) other['msvalidate.01'] = env.BING_SITE_VERIFICATION;
  const verification =
    env.GOOGLE_SITE_VERIFICATION || Object.keys(other).length
      ? { ...(env.GOOGLE_SITE_VERIFICATION ? { google: env.GOOGLE_SITE_VERIFICATION } : {}), ...(Object.keys(other).length ? { other } : {}) }
      : undefined;

  return {
    description: SITE.description,
    openGraph: { ...OG_BASE, type: 'website', title: SITE.title, description: SITE.description, images: [OG_IMAGE] },
    twitter: { card: 'summary_large_image', title: SITE.title, description: SITE.description, images: [OG_IMAGE] },
    metadataBase: new URL(SITE.url),
    title: { default: SITE.title, template: `%s · ${SITE.name}` },
    applicationName: SITE.name,
    authors: [{ name: SITE.author, url: SITE.url }],
    creator: SITE.author,
    publisher: SITE.author,
    formatDetection: { telephone: false, email: false, address: false },
    // index · follow 는 기본값이라 쓰지 않는다 — 쓰면 404 의 noindex 옆에 `index, follow` 가 함께 나간다(qa 실측)
    robots: { googleBot: { 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } },
    alternates: { types: RSS },
    ...(verification ? { verification } : {}),
  };
}
