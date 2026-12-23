import type { PostMeta } from '../blog/types';
import { LANDING } from '../landing/content/landing';
import { MASTHEAD } from '../shell/site';

/**
 * 사이트 메타 SSOT — 도메인 · 이름 · 저자. 사실(이름 · 역할 · 링크)은 랜딩 content 에서만 가져온다(규칙 5).
 * sitemap · robots · RSS · llms.txt · JSON-LD · <head> 메타가 모두 이 값을 쓴다.
 */
export const SITE = {
  url: 'https://buddle.it.kr',
  /** 서비스 이름 = 헤더 로고(대문자 B, 2026-12-03). 도메인 · 계정 id 는 소문자 그대로 */
  name: MASTHEAD.brand,
  title: `${MASTHEAD.brand} — ${LANDING.hero.name}`,
  description: 'Frontend Developer · AX Instructor. 기업·기관 AI 교육 기술 강사(실습 지도 · 멘토링), 해커톤 TA. 커리큘럼 설계 · 메인 강의 가능(NCS 확인강사).',
  blogTitle: `${MASTHEAD.brand} 블로그`,
  blogDescription: '프론트엔드 개발 · 트러블슈팅 · 회고 글. 2022년부터 velog 에 쓴 글을 옮겨 왔어요.',
  locale: 'ko_KR',
  language: 'ko-KR',
  author: LANDING.hero.name,
  role: LANDING.hero.role,
  email: LANDING.contact.email,
  sameAs: LANDING.contact.links.map((l) => l.href) as string[],
  /** 기본 OG 이미지(app/og.png/route.tsx) — 1200×630 */
  ogImage: '/og.png',
} as const;

/** 경로 → 절대 URL. 한글 슬러그는 퍼센트 인코딩된다 */
export const absolute = (path: string) => new URL(path, SITE.url).toString();

export const postPath = (slug: string) => `/blog/${slug}`;

/** velog 에서 옮긴 글의 `updated` 는 내보내기 시각이라 내용 변경을 뜻하지 않는다 → 게시일 */
export const postModified = (p: Pick<PostMeta, 'source' | 'date' | 'updated'>) => (p.source === 'velog' ? p.date : p.updated);
