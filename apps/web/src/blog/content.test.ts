// @vitest-environment node
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';

import { createFileSource } from './posts';
import { renderMarkdown } from './render';

/**
 * 실제 글(content/posts) 전체 검사 — migrate-velog 결과가 빌드 · 공개 규칙을 지키는지.
 */
const WEB = join(__dirname, '../..');
const source = createFileSource(join(WEB, 'content/posts'));

/** 고객사 실명 목록은 비공개 → 랜딩 · 캘린더의 로컬 전용 목록(gitignore)이 있을 때만 검사한다 */
const PRIVATE_WORDS = ['src/landing/leaks.local.json', 'src/calendar/leaks.local.json']
  .map((f) => join(WEB, f))
  .filter(existsSync)
  .flatMap((f) => JSON.parse(readFileSync(f, 'utf8')) as string[]);

/**
 * 사용자 확인을 거친 예외(2026-12-03): 고객사 관계가 아니라 직접 참석한 공개 행사 후기.
 * 예외는 글 단위로만 둔다 — 다른 글에 같은 이름이 나오면 다시 잡힌다.
 */
const LEAK_EXEMPT = new Set(['점핏-x-삼성-개발자-컨퍼런스-정보의-접근성-후기']);

describe('content/posts', async () => {
  const list = await source.list();

  it('has the migrated velog posts with unique slugs', () => {
    expect(list.length).toBe(84);
    expect(new Set(list.map((p) => p.slug)).size).toBe(list.length);
    for (const p of list) {
      expect(p.slug).toMatch(/^[^\s/?#%.]+$/);
      expect(Number.isNaN(Date.parse(p.date))).toBe(false);
    }
  });

  it('references only same-origin images that exist in public/', async () => {
    for (const meta of list) {
      const post = (await source.get(meta.slug))!;
      const refs = [
        ...[...post.body.matchAll(/!\[[^\]]*\]\(([^)\s]+)/g)].map((m) => m[1]),
        ...(meta.thumbnail ? [meta.thumbnail] : []),
      ].filter((u) => u.startsWith('/blog/img/'));
      for (const u of refs) expect(existsSync(join(WEB, 'public', u)), `${meta.slug}: ${u}`).toBe(true);
    }
  });

  it('renders every post without throwing', async () => {
    for (const meta of list) {
      const { content } = await renderMarkdown((await source.get(meta.slug))!.body);
      expect(renderToStaticMarkup(content as React.ReactElement).length).toBeGreaterThan(0);
    }
  }, 60_000);

  it.skipIf(PRIVATE_WORDS.length === 0)('contains no client names outside approved exceptions', async () => {
    const hits: string[] = [];
    for (const meta of list) {
      if (LEAK_EXEMPT.has(meta.slug)) continue;
      const text = `${meta.title}\n${(await source.get(meta.slug))!.body}`;
      for (const w of PRIVATE_WORDS) if (text.includes(w)) hits.push(meta.slug);
    }
    expect(hits).toEqual([]);
  });
});
