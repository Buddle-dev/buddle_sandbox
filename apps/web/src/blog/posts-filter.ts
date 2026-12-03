import type { Category, PostMeta } from './types';

/**
 * 환경과 무관한 문자열 비교(UTF-16 코드 단위). localeCompare 는 Node(빌드)와 브라우저의 ICU 로캘이 달라
 * 같은 입력에서 순서가 갈렸다 → 정적 HTML 과 하이드레이션 결과가 어긋남(2026-12-03 실측: 회고 ↔ nextjs).
 */
export const byCodeUnit = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

export interface PostFilter {
  category?: Category | null;
  tag?: string | null;
  q?: string | null;
}

export function filterPosts<T extends PostMeta>(list: T[], { category, tag, q }: PostFilter): T[] {
  const needle = q?.trim().toLowerCase();
  return list.filter(
    (p) =>
      (!category || p.category === category) &&
      (!tag || p.tags.includes(tag)) &&
      (!needle || [p.title, p.excerpt, ...p.tags].some((s) => s.toLowerCase().includes(needle))),
  );
}

export function tagCounts(list: PostMeta[]): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of list) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || byCodeUnit(a.tag, b.tag));
}

/** list 는 최신순 — newer 는 앞 글, older 는 뒤 글 */
export function adjacent<T extends PostMeta>(list: T[], slug: string): { newer: T | null; older: T | null } {
  const i = list.findIndex((p) => p.slug === slug);
  if (i < 0) return { newer: null, older: null };
  return { newer: list[i - 1] ?? null, older: list[i + 1] ?? null };
}
