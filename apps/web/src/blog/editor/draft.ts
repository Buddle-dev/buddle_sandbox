import type { Category } from '../types';

export const DRAFT_STATUSES = [
  { value: 'draft', label: '초안' },
  { value: 'review', label: '검토 중' },
  { value: 'published', label: '게시' },
] as const;
export type DraftStatus = (typeof DRAFT_STATUSES)[number]['value'];

/** 에디터의 글 — 본문은 마크다운(content/posts 와 같은 형식). Supabase 로 넘어가도 content_md 가 원본이다(architecture.md §1.6) */
export interface Draft {
  id: string;
  title: string;
  slug: string;
  category: Category;
  status: DraftStatus;
  tags: string[];
  body: string;
  createdAt: string;
  updatedAt: string;
}

export function newDraft(now = new Date(), id: string = crypto.randomUUID()): Draft {
  const iso = now.toISOString();
  return { id, title: '', slug: '', category: '개발', status: 'draft', tags: [], body: '', createdAt: iso, updatedAt: iso };
}

/** 제목 → 슬러그. 한글 유지, 앞쪽 이모지 제거, URL 예약 문자 · 공백 · 점은 - (tools/migrate-velog.mjs 와 같은 규칙) */
export function slugFromTitle(title: string): string {
  return title
    .normalize('NFC')
    .replace(/^[^\p{L}\p{N}]+/u, '')
    .replace(/[.\s/\\?#%&=+:;,'"<>|*()[\]{}!@$^`~]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 80)
    .replace(/-$/, '');
}

export function wordCount(markdown: string): number {
  const text = markdown.replace(/[#>*_`~[\]()!-]+/g, ' ').trim();
  return text ? text.split(/\s+/).length : 0;
}

export interface Problem {
  field: 'title' | 'category' | 'body' | 'slug';
  message: string;
}

/** 게시 전 검증(STATES.md): 제목 · 카테고리 · 본문 1블록 */
export function publishProblems(d: Draft): Problem[] {
  const out: Problem[] = [];
  if (!d.title.trim()) out.push({ field: 'title', message: '제목을 입력해 주세요.' });
  if (!d.category) out.push({ field: 'category', message: '카테고리를 골라 주세요.' });
  if (!d.body.trim()) out.push({ field: 'body', message: '본문을 한 줄 이상 써 주세요.' });
  if (d.title.trim() && !(d.slug || slugFromTitle(d.title))) out.push({ field: 'slug', message: '주소(슬러그)를 정해 주세요.' });
  return out;
}

/** content/posts/*.md 와 같은 frontmatter — 내보낸 파일을 그대로 저장소에 넣으면 블로그에 뜬다 */
export function toMarkdownFile(d: Draft): string {
  const front = {
    title: d.title,
    slug: d.slug || slugFromTitle(d.title),
    date: d.createdAt,
    updated: d.updatedAt,
    category: d.category,
    series: null,
    tags: d.tags,
    thumbnail: null,
    source: 'native',
    source_url: null,
    source_id: d.id,
  };
  const yaml = Object.entries(front)
    .map(([k, v]) => `${k}: ${JSON.stringify(v)}`)
    .join('\n');
  return `---\n${yaml}\n---\n\n${d.body.trim()}\n`;
}
