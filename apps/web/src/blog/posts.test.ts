import { join } from 'node:path';

import { adjacent, createFileSource, excerptOf, filterPosts, readingMinutesOf, tagCounts } from './posts';

const FIXTURES = join(__dirname, '__fixtures__/posts');

describe('createFileSource', () => {
  const source = createFileSource(FIXTURES);

  it('lists posts newest first with normalized meta', async () => {
    const list = await source.list();
    expect(list.map((p) => p.slug)).toEqual(['newer', 'older']);
    expect(list[1]).toMatchObject({
      title: '오래된 글',
      category: '개발',
      series: 'TIL',
      tags: ['React', 'TIL'],
      source: 'velog',
      sourceUrl: 'https://velog.io/@buddle6091/older',
      thumbnail: null,
    });
    expect(list[1].excerpt).toBe('큰 제목 본문 강조 와 링크 그리고 코드.');
    expect(list[1]).not.toHaveProperty('body');
  });

  it('gets one post with its markdown body, null when missing', async () => {
    const post = await source.get('newer');
    expect(post?.body).toContain('## 들어가며');
    expect(await source.get('nope')).toBeNull();
  });

  it('rejects path traversal slugs', async () => {
    expect(await source.get('../older')).toBeNull();
  });
});

describe('excerptOf', () => {
  it('drops code, images, html and markdown syntax and truncates', () => {
    const md = '# 제목\n\n```ts\nconst x = 1;\n```\n\n<div>html</div>\n\n![alt](/a.png)\n\n> 인용\n- 목록 *기울임*\n1. ~~번호~~';
    expect(excerptOf(md)).toBe('제목 html 인용 목록 기울임 번호');
    expect(excerptOf('가'.repeat(300)).length).toBeLessThanOrEqual(141);
    expect(excerptOf('가'.repeat(300)).endsWith('…')).toBe(true);
  });
});

describe('readingMinutesOf', () => {
  it('is at least 1 and grows with length', () => {
    expect(readingMinutesOf('짧다')).toBe(1);
    expect(readingMinutesOf('가'.repeat(2000))).toBe(4);
  });
});

describe('filterPosts · tagCounts · adjacent', () => {
  const base = { updated: '', series: null, thumbnail: null, source: 'velog' as const, sourceUrl: null, readingMinutes: 1 };
  const posts = [
    { ...base, slug: 'c', title: 'Vue 무한 스크롤', date: '2024-01-03', category: '개발' as const, tags: ['Vue'], excerpt: '스크롤' },
    { ...base, slug: 'b', title: '해커톤 회고', date: '2024-01-02', category: '회고' as const, tags: ['회고', 'React'], excerpt: '팀' },
    { ...base, slug: 'a', title: 'React Query', date: '2024-01-01', category: '개발' as const, tags: ['React'], excerpt: '캐시 무효화' },
  ];

  it('filters by category, tag and case-insensitive query over title/excerpt/tags', () => {
    expect(filterPosts(posts, { category: '개발' }).map((p) => p.slug)).toEqual(['c', 'a']);
    expect(filterPosts(posts, { tag: 'React' }).map((p) => p.slug)).toEqual(['b', 'a']);
    expect(filterPosts(posts, { q: 'react' }).map((p) => p.slug)).toEqual(['b', 'a']);
    expect(filterPosts(posts, { q: '무효화' }).map((p) => p.slug)).toEqual(['a']);
    expect(filterPosts(posts, { category: '회고', tag: 'Vue' })).toEqual([]);
    expect(filterPosts(posts, {})).toHaveLength(3);
  });

  it('counts tags by frequency then name', () => {
    expect(tagCounts(posts)).toEqual([
      { tag: 'React', count: 2 },
      { tag: 'Vue', count: 1 },
      { tag: '회고', count: 1 },
    ]);
  });

  it('orders equal-count tags by code unit, not locale (same on server and browser)', () => {
    const t = tagCounts([{ ...posts[0], tags: ['회고', 'nextjs', 'React'] }]).map((x) => x.tag);
    expect(t).toEqual(['React', 'nextjs', '회고']);
  });

  it('finds newer and older neighbours', () => {
    expect(adjacent(posts, 'b')).toEqual({ newer: posts[0], older: posts[2] });
    expect(adjacent(posts, 'c')).toEqual({ newer: null, older: posts[1] });
    expect(adjacent(posts, 'zzz')).toEqual({ newer: null, older: null });
  });
});
