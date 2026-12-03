import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import matter from 'gray-matter';

import { byCodeUnit } from './posts-filter';
import { CATEGORIES, type Category, type Post, type PostMeta, type PostSource } from './types';

const EXCERPT_MAX = 140;
/** 한국어 본문 기준 분당 약 500자 */
const CHARS_PER_MINUTE = 500;

/** 마크다운 → 한 줄 요약. 코드 블록 · 이미지 · HTML 태그 · 강조 기호를 걷어낸다 */
export function excerptOf(markdown: string, max = EXCERPT_MAX): string {
  const text = markdown
    .replace(/^ {0,3}(```|~~~)[\s\S]*?^ {0,3}\1[ \t]*$/gm, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/^ {0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
    .replace(/(\*\*|__|~~|\*|_|`)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

export function readingMinutesOf(markdown: string): number {
  return Math.max(1, Math.round(markdown.replace(/\s+/g, '').length / CHARS_PER_MINUTE));
}

const asCategory = (v: unknown): Category => (CATEGORIES.includes(v as Category) ? (v as Category) : '개발');
const asString = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

function toPost(data: Record<string, unknown>, body: string, fallbackSlug: string): Post {
  const date = asString(data.date) ?? new Date(0).toISOString();
  return {
    slug: asString(data.slug) ?? fallbackSlug,
    title: asString(data.title) ?? fallbackSlug,
    date,
    updated: asString(data.updated) ?? date,
    category: asCategory(data.category),
    series: asString(data.series),
    tags: Array.isArray(data.tags) ? data.tags.filter((t): t is string => typeof t === 'string') : [],
    thumbnail: asString(data.thumbnail),
    source: data.source === 'native' ? 'native' : 'velog',
    sourceUrl: asString(data.source_url),
    excerpt: excerptOf(body),
    readingMinutes: readingMinutesOf(body),
    body,
  };
}

const metaOf = (post: Post): PostMeta => {
  const { body, ...meta } = post;
  void body;
  return meta;
};
const newestFirst = (a: PostMeta, b: PostMeta) => byCodeUnit(b.date, a.date) || byCodeUnit(a.slug, b.slug);

/** content/posts/*.md 를 읽는 원본. 슬러그는 파일 이름과 같다(migrate-velog 가 보장) */
export function createFileSource(dir: string): PostSource {
  let cache: Promise<Post[]> | null = null;
  const load = () =>
    (cache ??= (async () => {
      const files = (await readdir(dir)).filter((f) => f.endsWith('.md'));
      const posts = await Promise.all(
        files.map(async (file) => {
          const { data, content } = matter(await readFile(join(dir, file), 'utf8'));
          return toPost(data, content.trim(), file.replace(/\.md$/, ''));
        }),
      );
      return posts.sort(newestFirst);
    })());

  return {
    async list() {
      return (await load()).map(metaOf);
    },
    async get(slug) {
      // 파일 경로를 슬러그로 만들지 않고 읽어 둔 목록에서 찾는다 — 경로 조작(../) 여지 없음
      return (await load()).find((p) => p.slug === slug) ?? null;
    },
  };
}

/** 앱이 쓰는 기본 원본 (빌드 시 cwd = apps/web) */
export const posts: PostSource = createFileSource(join(process.cwd(), 'content/posts'));

// 클라이언트(목록 필터)도 쓰는 순수 함수 — node:fs 를 끌고 가지 않도록 파일을 나눴다
export { adjacent, filterPosts, type PostFilter, tagCounts } from './posts-filter';
