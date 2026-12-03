'use client';

import * as React from 'react';
import Link from 'next/link';
import { Search } from 'lucide-react';

import { Badge } from '@sandbox/ui/components/badge';
import { Button } from '@sandbox/ui/components/button';
import { EmptyState } from '@sandbox/ui/components/empty-state';
import { Input } from '@sandbox/ui/components/input';
import { cn } from '@sandbox/ui/lib/utils';

import { formatDate, yearOf } from './format';
import { filterPosts, tagCounts } from './posts-filter';
import { CATEGORIES, type Category, type PostMeta } from './types';

const TAGS_COLLAPSED = 12;

interface Filter {
  category: Category | null;
  tag: string | null;
  q: string;
}

const readFilter = (params: URLSearchParams): Filter => {
  const c = params.get('category');
  return {
    category: CATEGORIES.includes(c as Category) ? (c as Category) : null,
    tag: params.get('tag'),
    q: params.get('q') ?? '',
  };
};

/**
 * 필터의 SSOT 는 주소(?category&tag&q) — 공유 가능한 링크가 된다. 기록을 쌓지 않도록 replaceState 로 바꾸고
 * 같은 탭의 구독자에게 알린다. 라우터를 거치지 않아 정적 페이지가 다시 렌더되지 않는다.
 */
const FILTER_EVENT = 'bs:blog-filter';

const writeFilter = ({ category, tag, q }: Filter) => {
  const next = new URLSearchParams();
  if (category) next.set('category', category);
  if (tag) next.set('tag', tag);
  // 입력 중 공백은 그대로 둔다(입력 칸 값이 곧 주소 값) — 거를 때 trim 한다
  if (q) next.set('q', q);
  const search = next.toString();
  window.history.replaceState(window.history.state, '', `${window.location.pathname}${search ? `?${search}` : ''}`);
  window.dispatchEvent(new Event(FILTER_EVENT));
};

const subscribe = (onChange: () => void) => {
  window.addEventListener(FILTER_EVENT, onChange);
  window.addEventListener('popstate', onChange);
  return () => {
    window.removeEventListener(FILTER_EVENT, onChange);
    window.removeEventListener('popstate', onChange);
  };
};
/** 서버(정적 프리렌더)는 필터 없음 → 전체 목록이 HTML 에 들어간다(JS 없이도 · 크롤러도 읽는다). 브라우저는 주소를 읽는다 */
const useSearch = () =>
  React.useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => '',
  );

/**
 * 블로그 목록 — 카테고리 · 태그 · 검색(클라이언트, 정적 인덱스) + 연도별 묶음.
 * 글 수가 수백 편이 되기 전까지는 전체 메타를 한 번에 내려 거르는 편이 빠르고 단순하다.
 */
export function BlogIndex({ posts }: { posts: PostMeta[] }) {
  const search = useSearch();
  const filter = React.useMemo(() => readFilter(new URLSearchParams(search)), [search]);
  const [allTags, setAllTags] = React.useState(false);

  const update = (patch: Partial<Filter>) => writeFilter({ ...filter, ...patch });

  const counts = React.useMemo(
    () => Object.fromEntries(CATEGORIES.map((c) => [c, posts.filter((p) => p.category === c).length])) as Record<Category, number>,
    [posts],
  );
  const tags = React.useMemo(() => tagCounts(posts), [posts]);
  const visibleTags = allTags ? tags : tags.slice(0, TAGS_COLLAPSED);
  // 접힌 상태에서 고른 태그가 목록 밖이면 함께 보여 준다
  if (filter.tag && !visibleTags.some((t) => t.tag === filter.tag)) {
    const picked = tags.find((t) => t.tag === filter.tag);
    if (picked) visibleTags.push(picked);
  }

  const shown = filterPosts(posts, filter);
  const years = shown.reduce<[string, PostMeta[]][]>((acc, p) => {
    const y = yearOf(p.date);
    const last = acc.at(-1);
    if (last && last[0] === y) last[1].push(p);
    else acc.push([y, [p]]);
    return acc;
  }, []);

  const categoryButton = (value: Category | null, label: string, count: number) => {
    const active = filter.category === value;
    return (
      <button
        key={label}
        type="button"
        aria-pressed={active}
        onClick={() => update({ category: value })}
        className={cn(
          'focus-ring -mb-px flex h-10 shrink-0 items-center gap-1.5 rounded-none border-b-2 text-label',
          'transition-colors duration-[var(--bs-motion-control)] ease-bs',
          active ? 'border-fg-default text-fg-default' : 'border-transparent text-fg-muted hover-fine:text-fg-default',
        )}
      >
        {label}
        <span className="font-mono text-caption tabular-nums text-fg-muted">{count}</span>
      </button>
    );
  };

  return (
    <div className="flex flex-col gap-10">
      <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border-default">
          <div role="group" aria-label="카테고리" className="flex gap-6 overflow-x-auto [scrollbar-width:none]">
            {categoryButton(null, '전체', posts.length)}
            {CATEGORIES.filter((c) => counts[c] > 0).map((c) => categoryButton(c, c, counts[c]))}
          </div>
          <div className="relative mb-3 w-full medium:w-72">
            <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-muted" />
            <Input
              type="search"
              aria-label="글 검색"
              placeholder="제목 · 내용 · 태그 검색"
              value={filter.q}
              onChange={(e) => update({ q: e.target.value })}
              className="pl-9"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label="태그">
          {visibleTags.map(({ tag, count }) => {
            const active = filter.tag === tag;
            return (
              <Badge key={tag} asChild variant={active ? 'accent' : 'outline'}>
                <button
                  type="button"
                  aria-pressed={active}
                  aria-label={`${tag}, ${count}편`}
                  onClick={() => update({ tag: active ? null : tag })}
                  className="cursor-pointer"
                >
                  {tag}
                  <span className="font-mono tabular-nums text-fg-muted"> {count}</span>
                </button>
              </Badge>
            );
          })}
          {tags.length > TAGS_COLLAPSED && (
            <button
              type="button"
              aria-expanded={allTags}
              onClick={() => setAllTags((v) => !v)}
              className="focus-ring rounded-sm px-1 text-caption font-semibold text-fg-link underline-offset-4 hover-fine:underline"
            >
              {allTags ? '태그 접기' : `태그 ${tags.length - TAGS_COLLAPSED}개 더 보기`}
            </button>
          )}
        </div>
      </div>

      <p aria-live="polite" className="font-mono text-label tabular-nums text-fg-muted">
        {shown.length}편
      </p>

      {shown.length === 0 ? (
        <EmptyState
          title="맞는 글이 없어요."
          description="다른 검색어나 태그로 찾아보세요."
          action={
            <Button variant="secondary" onClick={() => update({ category: null, tag: null, q: '' })}>
              조건 지우기
            </Button>
          }
        />
      ) : (
        <div className="flex flex-col gap-12">
          {years.map(([year, list]) => (
            <section key={year} aria-labelledby={`year-${year}`} className="grid gap-x-8 gap-y-2 expanded:grid-cols-[120px_minmax(0,1fr)]">
              <h2 id={`year-${year}`} className="font-mono text-h3 tabular-nums text-fg-muted expanded:sticky expanded:top-28 expanded:self-start">
                {year}
              </h2>
              <ol className="flex flex-col border-t border-border-default">
                {list.map((p) => (
                  <li key={p.slug} className="list-none border-b border-border-default">
                    <PostRow post={p} />
                  </li>
                ))}
              </ol>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function PostRow({ post: p }: { post: PostMeta }) {
  return (
    <article className="group relative flex gap-5 py-6">
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="flex flex-wrap items-center gap-x-2 font-mono text-caption tabular-nums text-fg-muted">
          <time dateTime={p.date}>{formatDate(p.date)}</time>
          <span aria-hidden="true">·</span>
          <span>{p.category}</span>
          {p.series && (
            <>
              <span aria-hidden="true">·</span>
              <span>{p.series}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{p.readingMinutes}분</span>
        </p>
        <h3 className="text-h3 text-fg-default">
          {/* 행 전체를 누를 수 있게 링크를 늘린다(after:inset-0). 이름은 제목만 */}
          <Link
            href={`/blog/${p.slug}`}
            className="focus-ring rounded-sm underline-offset-4 after:absolute after:inset-0 group-hover-fine:underline"
          >
            {p.title}
          </Link>
        </h3>
        {p.excerpt && <p className="line-clamp-2 text-body text-fg-body">{p.excerpt}</p>}
      </div>
      {p.thumbnail && (
        <img
          src={p.thumbnail}
          alt=""
          loading="lazy"
          decoding="async"
          className="hidden size-24 shrink-0 self-center rounded-md border border-border-default object-cover medium:block"
        />
      )}
    </article>
  );
}
