import { fireEvent, render, screen, within } from '@testing-library/react';
import { renderToString } from 'react-dom/server';

import { BlogIndex } from './blog-index';
import type { PostMeta } from './types';


const base = { updated: '', series: null, thumbnail: null, source: 'velog' as const, sourceUrl: null, readingMinutes: 3 };
const POSTS: PostMeta[] = [
  { ...base, slug: 'vue', title: 'Vue 무한 스크롤', date: '2024-01-03T00:00:00Z', category: '개발', tags: ['Vue'], excerpt: '스크롤 구현' },
  { ...base, slug: 'hack', title: '해커톤 회고', date: '2023-05-02T00:00:00Z', category: '회고', tags: ['회고', 'React'], excerpt: '팀 이야기' },
  { ...base, slug: 'rq', title: 'React Query', date: '2023-01-01T00:00:00Z', category: '개발', tags: ['React'], excerpt: '캐시 무효화' },
];

const titles = () => screen.getAllByRole('article').map((a) => within(a).getByRole('heading').textContent);

describe('BlogIndex', () => {
  beforeEach(() => {
    window.history.replaceState(null, '', '/blog');
  });

  it('lists every post newest first, grouped by year, linking to /blog/<slug>', () => {
    render(<BlogIndex posts={POSTS} />);
    expect(titles()).toEqual(['Vue 무한 스크롤', '해커톤 회고', 'React Query']);
    expect(screen.getByRole('heading', { level: 2, name: '2024' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: '2023' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'React Query' })).toHaveAttribute('href', '/blog/rq');
    expect(screen.getByText('3편')).toBeInTheDocument();
  });

  it('filters by category and syncs the url', () => {
    render(<BlogIndex posts={POSTS} />);
    fireEvent.click(within(screen.getByRole('group', { name: '카테고리' })).getByRole('button', { name: /회고/ }));
    expect(titles()).toEqual(['해커톤 회고']);
    expect(window.location.search).toBe(`?category=${encodeURIComponent('회고')}`);
    fireEvent.click(within(screen.getByRole('group', { name: '카테고리' })).getByRole('button', { name: /전체/ }));
    expect(titles()).toHaveLength(3);
    expect(window.location.search).toBe('');
  });

  it('filters by tag toggle and search query', () => {
    render(<BlogIndex posts={POSTS} />);
    fireEvent.click(screen.getByRole('button', { name: 'React, 2편' }));
    expect(titles()).toEqual(['해커톤 회고', 'React Query']);
    fireEvent.change(screen.getByRole('searchbox', { name: '글 검색' }), { target: { value: '무효화' } });
    expect(titles()).toEqual(['React Query']);
    fireEvent.click(screen.getByRole('button', { name: 'React, 2편' }));
    expect(titles()).toEqual(['React Query']);
  });

  it('reads the initial filter from the url and shows an empty state with a reset', () => {
    window.history.replaceState(null, '', `/blog?q=${encodeURIComponent('없는말')}`);
    render(<BlogIndex posts={POSTS} />);
    expect(screen.queryAllByRole('article')).toHaveLength(0);
    expect(screen.getByText('맞는 글이 없어요.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '조건 지우기' }));
    expect(titles()).toHaveLength(3);
  });

  it('server render (static prerender) contains the full unfiltered list even when the url has a filter', () => {
    window.history.replaceState(null, '', '/blog?tag=Vue');
    const html = renderToString(<BlogIndex posts={POSTS} />);
    for (const p of POSTS) expect(html).toContain(`href="/blog/${p.slug}"`);
  });
});
