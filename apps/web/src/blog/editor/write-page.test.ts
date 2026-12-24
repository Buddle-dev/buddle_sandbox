import { beforeEach, describe, expect, it, vi } from 'vitest';

const canWrite = vi.hoisted(() => vi.fn<() => Promise<boolean>>());
vi.mock('./can-write', () => ({ canWrite }));
vi.mock('./editor-loader', () => ({ EditorLoader: () => null }));

import * as page from '../../../app/write/[[...id]]/page';

const NOT_FOUND = { digest: 'NEXT_HTTP_ERROR_FALLBACK;404' };

describe('/write 게이트', () => {
  beforeEach(() => canWrite.mockReset());

  it('막혀 있으면 메타도 404 — 탭 제목 「글쓰기」로 존재를 드러내지 않는다', async () => {
    canWrite.mockResolvedValue(false);
    expect('metadata' in page).toBe(false); // 정적 metadata 는 판정과 무관하게 나간다
    await expect(page.generateMetadata()).rejects.toMatchObject(NOT_FOUND);
    await expect(page.default({ params: Promise.resolve({}) })).rejects.toMatchObject(NOT_FOUND);
  });

  it('소유자에게는 제목을 주고 색인을 막는다', async () => {
    canWrite.mockResolvedValue(true);
    expect(await page.generateMetadata()).toEqual({ title: '글쓰기', robots: { index: false, follow: false } });
  });
});
