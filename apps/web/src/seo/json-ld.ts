import type { PostMeta } from '../blog/types';
import { LANDING } from '../landing/content/landing';
import { SITE, absolute, postModified, postPath } from './site';

/**
 * schema.org 구조화 데이터 — 검색 엔진 리치 결과와 AI 답변 엔진(GEO)이 "누가 · 무엇을 · 언제" 를 읽는 통로.
 * 값은 화면에 이미 있는 사실만 쓴다(랜딩 content · 글 frontmatter). 페이지마다 @graph 로 묶어 <script type="application/ld+json"> 하나로 싣는다.
 */

const PERSON_ID = `${SITE.url}/#person`;
const WEBSITE_ID = `${SITE.url}/#website`;
const BLOG_ID = `${SITE.url}/blog#blog`;

type Node = Record<string, unknown>;

export function personLd() {
  return {
    '@type': 'Person',
    '@id': PERSON_ID,
    name: SITE.author,
    alternateName: SITE.name,
    url: absolute('/'),
    jobTitle: SITE.role,
    description: LANDING.hero.lines[0],
    email: `mailto:${SITE.email}`,
    sameAs: SITE.sameAs,
  };
}

export function websiteLd() {
  return {
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    url: absolute('/'),
    name: SITE.name,
    alternateName: SITE.title,
    description: SITE.description,
    inLanguage: SITE.language,
    publisher: { '@id': PERSON_ID },
  };
}

export function blogLd(list: readonly PostMeta[]) {
  return {
    '@type': 'Blog',
    '@id': BLOG_ID,
    url: absolute('/blog'),
    name: SITE.blogTitle,
    description: SITE.blogDescription,
    inLanguage: SITE.language,
    author: { '@id': PERSON_ID },
    isPartOf: { '@id': WEBSITE_ID },
    blogPost: list.map((p) => ({
      '@type': 'BlogPosting',
      headline: p.title,
      url: absolute(postPath(p.slug)),
      datePublished: p.date,
    })),
  };
}

export function blogPostingLd(p: PostMeta) {
  const url = absolute(postPath(p.slug));
  return {
    '@type': 'BlogPosting',
    '@id': `${url}#post`,
    headline: p.title,
    description: p.excerpt,
    url,
    mainEntityOfPage: url,
    datePublished: p.date,
    dateModified: postModified(p),
    image: absolute(p.thumbnail ?? SITE.ogImage),
    keywords: p.tags.join(', '),
    articleSection: p.category,
    inLanguage: SITE.language,
    author: { '@id': PERSON_ID },
    publisher: { '@id': PERSON_ID },
    isPartOf: { '@id': BLOG_ID },
    ...(p.sourceUrl ? { isBasedOn: p.sourceUrl } : {}),
  };
}

export function breadcrumbLd(items: ReadonlyArray<{ name: string; path: string }>) {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: items.map((it, i) => ({ '@type': 'ListItem', position: i + 1, name: it.name, item: absolute(it.path) })),
  };
}

export const graph = (...nodes: Node[]) => ({ '@context': 'https://schema.org', '@graph': nodes });

/** `</script>` 로 태그를 닫는 주입을 막는다 — JSON 안의 < 는 < 로 */
export const serializeLd = (data: unknown) => JSON.stringify(data).replace(/</g, '\\u003c');
