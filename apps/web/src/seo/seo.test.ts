import { describe, expect, it } from 'vitest';

import { LANDING } from '../landing/content/landing';
import type { PostMeta } from '../blog/types';
import { blogLd, blogPostingLd, breadcrumbLd, graph, personLd, serializeLd, websiteLd } from './json-ld';
import { buildLlmsTxt } from './llms';
import { pageMetadata, siteMetadata } from './metadata';
import { buildRss } from './rss';
import { SITE, absolute, postModified } from './site';
import { readTokenColor } from './token-colors';

const post = (over: Partial<PostMeta> = {}): PostMeta => ({
  slug: '이벤트-버블링',
  title: '이벤트 버블링 <막기> & 위임',
  date: '2022-10-19T12:04:07.939Z',
  updated: '2026-11-06T05:10:23.612Z',
  category: '개발',
  series: null,
  tags: ['React', 'TIL'],
  thumbnail: '/blog/img/a.jpg',
  source: 'velog',
  sourceUrl: 'https://velog.io/@buddle6091/x',
  excerpt: '요약 문장',
  readingMinutes: 3,
  ...over,
});

describe('site', () => {
  it('서비스 이름은 Buddle(대문자 B) — 제목 · OG 사이트명 · 제목 템플릿', () => {
    expect(SITE.name).toBe('Buddle');
    expect(SITE.title.startsWith('Buddle — ')).toBe(true);
    expect(siteMetadata({}).title).toEqual({ default: SITE.title, template: '%s · Buddle' });
  });

  it('absolute — 한글 경로를 인코딩한 절대 URL', () => {
    expect(absolute('/blog/이벤트')).toBe('https://buddle.it.kr/blog/%EC%9D%B4%EB%B2%A4%ED%8A%B8');
    expect(absolute('/')).toBe('https://buddle.it.kr/');
  });

  it('postModified — velog 글의 updated 는 내보내기 시각이라 게시일을 쓴다', () => {
    expect(postModified(post())).toBe('2022-10-19T12:04:07.939Z');
    expect(postModified(post({ source: 'native' }))).toBe('2026-11-06T05:10:23.612Z');
  });
});

describe('JSON-LD', () => {
  it('Person — 랜딩 content 의 이름 · 역할 · 외부 링크만 쓴다(새 사실을 만들지 않는다)', () => {
    const p = personLd();
    expect(p['@type']).toBe('Person');
    expect(p.name).toBe(LANDING.hero.name);
    expect(p.jobTitle).toBe(LANDING.hero.role);
    expect(p.sameAs).toEqual(LANDING.contact.links.map((l) => l.href));
    expect(p.url).toBe(`${SITE.url}/`);
  });

  it('WebSite — 한국어 · 저자 참조', () => {
    const w = websiteLd();
    expect(w).toMatchObject({ '@type': 'WebSite', inLanguage: 'ko-KR', publisher: { '@id': personLd()['@id'] } });
  });

  it('BlogPosting — 게시일 · 수정일 · 저자 · 대표 이미지(절대 URL) · 원문', () => {
    const b = blogPostingLd(post());
    expect(b).toMatchObject({
      '@type': 'BlogPosting',
      headline: '이벤트 버블링 <막기> & 위임',
      datePublished: '2022-10-19T12:04:07.939Z',
      dateModified: '2022-10-19T12:04:07.939Z',
      url: absolute('/blog/이벤트-버블링'),
      image: absolute('/blog/img/a.jpg'),
      keywords: 'React, TIL',
      articleSection: '개발',
      isBasedOn: 'https://velog.io/@buddle6091/x',
      author: { '@id': personLd()['@id'] },
    });
  });

  it('BlogPosting — 썸네일이 없으면 사이트 기본 OG 이미지', () => {
    expect(blogPostingLd(post({ thumbnail: null })).image).toBe(absolute(SITE.ogImage));
  });

  it('Blog — 글 목록을 blogPost 로', () => {
    const b = blogLd([post(), post({ slug: 'b', title: 'B' })]);
    expect(b['@type']).toBe('Blog');
    expect(b.blogPost).toHaveLength(2);
    expect(b.blogPost[1]).toMatchObject({ headline: 'B', url: absolute('/blog/b') });
  });

  it('BreadcrumbList — 순서대로 position 1부터', () => {
    const b = breadcrumbLd([
      { name: '홈', path: '/' },
      { name: '블로그', path: '/blog' },
    ]);
    expect(b.itemListElement.map((i) => [i.position, i.name, i.item])).toEqual([
      [1, '홈', absolute('/')],
      [2, '블로그', absolute('/blog')],
    ]);
  });

  it('serializeLd — </script> 로 태그를 닫을 수 없게 < 를 이스케이프', () => {
    const s = serializeLd(graph({ '@type': 'Thing', name: '</script><script>alert(1)</script>' }));
    expect(s).not.toContain('<');
    expect(JSON.parse(s)['@graph'][0].name).toBe('</script><script>alert(1)</script>');
    expect(JSON.parse(s)['@context']).toBe('https://schema.org');
  });
});

describe('metadata', () => {
  it('pageMetadata — canonical · OG(사이트명 · 로케일 · 기본 이미지) · 트위터 카드', () => {
    const m = pageMetadata({ title: '블로그', description: '설명', path: '/blog' });
    expect(m.alternates?.canonical).toBe('/blog');
    expect(m.openGraph).toMatchObject({ siteName: SITE.name, locale: 'ko_KR', url: '/blog', title: '블로그', description: '설명', type: 'website' });
    expect(m.openGraph?.images).toEqual([expect.objectContaining({ url: SITE.ogImage, width: 1200, height: 630 })]);
    expect(m.twitter).toMatchObject({ card: 'summary_large_image', title: '블로그' });
  });

  it('pageMetadata — 모든 페이지에 RSS 자동 발견 링크(Next 는 하위 alternates 가 상위 것을 통째로 대체한다)', () => {
    const m = pageMetadata({ title: 't', description: 'd', path: '/blog/x' });
    expect(m.alternates?.types).toEqual({ 'application/rss+xml': [{ url: '/rss.xml', title: SITE.blogTitle }] });
  });

  it('pageMetadata — absoluteTitle 이면 제목 템플릿(%s · Buddle)을 붙이지 않는다', () => {
    expect(pageMetadata({ title: SITE.title, description: 'd', path: '/', absoluteTitle: true }).title).toEqual({ absolute: SITE.title });
  });

  it('pageMetadata — 글 대표 이미지가 있으면 그것을 쓴다', () => {
    const m = pageMetadata({ title: 't', description: 'd', path: '/blog/x', image: '/blog/img/a.jpg' });
    expect(m.openGraph?.images).toEqual(['/blog/img/a.jpg']);
    expect(m.twitter?.images).toEqual(['/blog/img/a.jpg']);
  });

  it('siteMetadata — 검색 엔진 소유 확인 값은 env 가 있을 때만', () => {
    expect(siteMetadata({}).verification).toBeUndefined();
    const v = siteMetadata({ GOOGLE_SITE_VERIFICATION: 'g', NAVER_SITE_VERIFICATION: 'n', BING_SITE_VERIFICATION: 'b' }).verification;
    expect(v).toEqual({ google: 'g', other: { 'naver-site-verification': 'n', 'msvalidate.01': 'b' } });
  });

  it('siteMetadata — canonical · og:url 을 내리지 않는다(메타를 빠뜨린 하위 페이지가 홈의 중복으로 선언되지 않게)', () => {
    const m = siteMetadata({});
    expect(m.alternates?.canonical).toBeUndefined();
    expect((m.openGraph as { url?: unknown }).url).toBeUndefined();
  });

  it('siteMetadata — 큰 이미지 미리보기(색인 지시는 기본값이라 내지 않는다) · RSS 링크', () => {
    const m = siteMetadata({});
    expect(m.metadataBase?.toString()).toBe(`${SITE.url}/`);
    expect(m.robots).toEqual({ googleBot: { 'max-image-preview': 'large', 'max-snippet': -1, 'max-video-preview': -1 } });
    expect(m.alternates?.types).toEqual({ 'application/rss+xml': [{ url: '/rss.xml', title: expect.any(String) }] });
  });
});

describe('RSS', () => {
  it('채널 · 아이템(링크 · guid · pubDate · 카테고리) · XML 이스케이프', () => {
    const xml = buildRss([post()]);
    expect(xml).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>/);
    expect(xml).toContain('<language>ko</language>');
    expect(xml).toContain('<title>이벤트 버블링 &lt;막기&gt; &amp; 위임</title>');
    expect(xml).toContain(`<link>${absolute('/blog/이벤트-버블링')}</link>`);
    expect(xml).toContain(`<guid isPermaLink="true">${absolute('/blog/이벤트-버블링')}</guid>`);
    expect(xml).toContain('<pubDate>Wed, 19 Oct 2022 12:04:07 GMT</pubDate>');
    expect(xml).toContain('<category>React</category>');
    expect(buildRss([post({ slug: 'a&b' })])).toContain('<link>https://buddle.it.kr/blog/a&amp;b</link>');
    expect(buildRss([post({ excerpt: 'x\u0007y' })])).toContain('<description>xy</description>');
    expect(xml).toContain(`<atom:link href="${SITE.url}/rss.xml" rel="self" type="application/rss+xml"/>`);
  });
});

describe('llms.txt', () => {
  it('제목(H1) · 요약 인용 · 페이지 · 글 목록을 마크다운 링크로', () => {
    const txt = buildLlmsTxt([post()]);
    expect(txt.startsWith(`# ${SITE.name} — ${LANDING.hero.name}\n`)).toBe(true);
    expect(txt).toContain(`> ${LANDING.hero.role}`);
    expect(txt).toContain(`- [블로그](${absolute('/blog')})`);
    expect(txt).toContain(`- [이벤트 버블링 <막기> & 위임](${absolute('/blog/이벤트-버블링')}): 요약 문장`);
  });
});

describe('token-colors', () => {
  it('packages/tokens primitives 에서 값을 읽는다(OG 이미지에 hex 를 하드코딩하지 않는다)', () => {
    expect(readTokenColor('obsidian-ink')).toMatch(/^#[0-9A-Fa-f]{6}$/);
    expect(() => readTokenColor('없는-토큰')).toThrow();
  });
});
