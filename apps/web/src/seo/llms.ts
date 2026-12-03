import type { PostMeta } from '../blog/types';
import { CALENDAR_COPY } from '../calendar/schedule';
import { LANDING } from '../landing/content/landing';
import { SITE, absolute, postPath } from './site';

/**
 * /llms.txt (llmstxt.org) — AI 답변 엔진이 사이트를 한 번에 파악하도록 쓰는 마크다운 요약.
 * 랜딩 content 의 문장 · 글 목록만 쓴다(새 수치 · 고객사 실명 없음).
 */
export function buildLlmsTxt(list: readonly PostMeta[]): string {
  const h = LANDING.hero;
  return [
    `# ${SITE.name} — ${h.name}`,
    '',
    `> ${h.role}. ${h.lines[0]}`,
    '',
    ...h.lines.slice(1),
    '',
    LANDING.teaching.roleNote,
    '',
    '## 페이지',
    '',
    `- [소개](${absolute('/')}): ${SITE.description}`,
    `- [블로그](${absolute('/blog')}): ${SITE.blogDescription}`,
    `- [교육 일정](${absolute('/calendar')}): ${CALENDAR_COPY.lead}`,
    `- [RSS](${absolute('/rss.xml')}): 블로그 새 글 피드`,
    '',
    '## 연락',
    '',
    `- 이메일: ${SITE.email}`,
    ...LANDING.contact.links.map((l) => `- [${l.label}](${l.href})`),
    '',
    '## 블로그 글',
    '',
    ...list.map((p) => `- [${p.title}](${absolute(postPath(p.slug))}): ${p.excerpt}`),
    '',
  ].join('\n');
}
