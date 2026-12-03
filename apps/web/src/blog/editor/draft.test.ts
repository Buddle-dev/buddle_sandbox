// @vitest-environment node
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { createFileSource } from '../posts';
import { newDraft, publishProblems, slugFromTitle, toMarkdownFile, wordCount } from './draft';

const NOW = new Date('2026-12-03T01:00:00.000Z');

describe('slugFromTitle', () => {
  it('keeps hangul, drops emoji/dates prefix noise and url-reserved characters', () => {
    expect(slugFromTitle('📆 22.10.16 - Redux Thunk')).toBe('22-10-16-Redux-Thunk');
    expect(slugFromTitle('React? 쿼리 #2 / 캐시')).toBe('React-쿼리-2-캐시');
    expect(slugFromTitle('   ')).toBe('');
    expect(slugFromTitle('가'.repeat(120)).length).toBeLessThanOrEqual(80);
  });
});

describe('newDraft', () => {
  it('starts as an empty 개발 draft', () => {
    const d = newDraft(NOW, 'id-1');
    expect(d).toMatchObject({ id: 'id-1', title: '', slug: '', category: '개발', status: 'draft', tags: [], body: '' });
    expect(d.createdAt).toBe(NOW.toISOString());
  });
});

describe('publishProblems', () => {
  it('requires title, category and at least one block of body', () => {
    expect(publishProblems(newDraft(NOW, 'x')).map((p) => p.field)).toEqual(['title', 'body']);
    expect(publishProblems({ ...newDraft(NOW, 'x'), title: '제목', body: '본문' })).toEqual([]);
  });

  it('rejects a title that yields no slug (emoji or symbols only)', () => {
    expect(publishProblems({ ...newDraft(NOW, 'x'), title: '🔥🔥', body: '본문' }).map((p) => p.field)).toEqual(['slug']);
  });
});

describe('wordCount', () => {
  it('counts whitespace separated words ignoring markdown syntax', () => {
    expect(wordCount('## 제목\n\n**굵은** 글과 `코드`')).toBe(4);
    expect(wordCount('')).toBe(0);
  });
});

describe('toMarkdownFile', () => {
  it('writes a file the blog source can read as a native post', async () => {
    const draft = { ...newDraft(NOW, 'uuid-9'), title: '새 글: "따옴표"', slug: 'new-post', tags: ['React'], body: '## 들어가며\n\n본문' };
    const dir = mkdtempSync(join(tmpdir(), 'posts-'));
    writeFileSync(join(dir, 'new-post.md'), toMarkdownFile(draft));
    const post = await createFileSource(dir).get('new-post');
    expect(post).toMatchObject({ title: '새 글: "따옴표"', category: '개발', tags: ['React'], source: 'native', sourceUrl: null, date: NOW.toISOString() });
    expect(post?.body).toBe('## 들어가며\n\n본문');
  });
});
