/** 블로그 글 — 지금 원본은 content/posts/*.md, 에디터를 켜면 Supabase posts 테이블(docs/architecture.md §1.6) */
export const CATEGORIES = ['개발', '회고', '강의'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface PostMeta {
  slug: string;
  title: string;
  /** 게시 시각 ISO (velog released_at) */
  date: string;
  updated: string;
  category: Category;
  series: string | null;
  tags: string[];
  thumbnail: string | null;
  source: 'velog' | 'native';
  sourceUrl: string | null;
  /** 본문에서 만든 요약(마크다운 기호 제거) */
  excerpt: string;
  readingMinutes: number;
}

export interface Post extends PostMeta {
  /** 마크다운 원문 */
  body: string;
}

/** 화면은 이 인터페이스만 본다 — 원본을 파일에서 DB 로 넘길 때 구현체만 바꾼다 */
export interface PostSource {
  /** 최신순 */
  list(): Promise<PostMeta[]>;
  get(slug: string): Promise<Post | null>;
}
