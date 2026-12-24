import 'fake-indexeddb/auto';

import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

import { newDraft } from './draft';
import { EditorApp } from './editor-app';
import { createIdbStore } from './store';

// jsdom 에 없는 레이아웃 API — ProseMirror 가 선택 영역 좌표를 물을 때 쓴다
beforeAll(() => {
  const rect = () => ({ x: 0, y: 0, width: 0, height: 0, top: 0, left: 0, right: 0, bottom: 0, toJSON: () => ({}) }) as DOMRect;
  Range.prototype.getBoundingClientRect = rect;
  Range.prototype.getClientRects = () => ({ length: 0, item: () => null, [Symbol.iterator]: [][Symbol.iterator] }) as unknown as DOMRectList;
  document.elementFromPoint = () => null;
});

const freshStore = () => createIdbStore(`editor-test-${Math.random()}`);

describe('EditorApp', () => {
  it('creates a new draft when no id is given and keeps it in the url', async () => {
    const store = freshStore();
    render(<EditorApp store={store} />);
    await waitFor(async () => expect(await store.list()).toHaveLength(1));
    const [d] = await store.list();
    expect(window.location.pathname).toBe(`/write/${d.id}`);
    expect(screen.getByRole('textbox', { name: '제목' })).toHaveValue('');
  });

  it('reuses the newest empty draft instead of piling up blank ones on /write', async () => {
    const store = freshStore();
    await store.put({ ...newDraft(new Date('2026-12-01'), 'blank'), updatedAt: '2026-12-02T00:00:00.000Z' });
    render(<EditorApp store={store} />);
    await waitFor(() => expect(window.location.pathname).toBe('/write/blank'));
    expect(await store.list()).toHaveLength(1);
  });

  it('deleting the open draft right after an edit does not resurrect it via autosave', async () => {
    const store = freshStore();
    await store.put({ ...newDraft(new Date('2026-12-01'), 'keep'), title: '남길 글', updatedAt: '2026-12-01T00:00:00.000Z' });
    await store.put({ ...newDraft(new Date('2026-12-02'), 'gone'), title: '지울 글', updatedAt: '2026-12-02T00:00:00.000Z' });
    render(<EditorApp store={store} initialId="gone" />);
    const title = await screen.findByDisplayValue('지울 글');
    const nav = screen.getAllByRole('navigation', { name: '초안 목록' })[0];
    fireEvent.keyDown(await within(nav).findByRole('button', { name: '지울 글 메뉴' }), { key: 'Enter' });
    const del = await screen.findByRole('menuitem', { name: '삭제' });
    // 디바운스(800ms) 안에서 고치고 바로 지운다
    fireEvent.change(title, { target: { value: '지울 글 수정' } });
    fireEvent.click(del);
    expect(await screen.findByDisplayValue('남길 글')).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 1000));
    expect((await store.list()).map((d) => d.id)).toEqual(['keep']);
  });

  it('derives the slug from the title and autosaves after the debounce', async () => {
    const store = freshStore();
    render(<EditorApp store={store} />);
    const title = await screen.findByRole('textbox', { name: '제목' });
    await waitFor(async () => expect(await store.list()).toHaveLength(1));
    fireEvent.change(title, { target: { value: 'React Query 캐시' } });
    expect(screen.getAllByRole('textbox', { name: '슬러그' })[0]).toHaveValue('React-Query-캐시');
    expect(screen.getByRole('status')).toHaveTextContent('입력 중');
    await waitFor(async () => expect((await store.list())[0].title).toBe('React Query 캐시'), { timeout: 3000 });
    // 저장소에 먼저 들어가고 상태 문구는 그다음 렌더에 바뀐다 — 바로 단언하면 부하가 있을 때 「저장 중…」을 본다
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('저장됨'));
  });

  it('opens an existing draft by id and shows its markdown in the md view', async () => {
    const store = freshStore();
    const d = { ...newDraft(new Date('2026-12-01'), 'known'), title: '있던 글', body: '## 소제목\n\n본문' };
    await store.put(d);
    render(<EditorApp store={store} initialId="known" />);
    expect(await screen.findByDisplayValue('있던 글')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'md' }));
    const md = screen.getAllByLabelText('마크다운 소스').at(-1)!;
    expect(md).toHaveTextContent('title: "있던 글"');
    expect(md).toHaveTextContent('## 소제목');
  });

  it('blocks publishing without a title and explains why', async () => {
    const store = freshStore();
    render(<EditorApp store={store} />);
    await waitFor(async () => expect(await store.list()).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: '게시하기' }));
    expect(await screen.findByText('제목을 입력해 주세요.')).toBeInTheDocument();
    expect(screen.getByRole('textbox', { name: '제목' })).toHaveAttribute('aria-invalid', 'true');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('lists drafts in the sidebar and switches between them', async () => {
    const store = freshStore();
    await store.put({ ...newDraft(new Date('2026-12-01'), 'a'), title: '첫 글', updatedAt: '2026-12-01T00:00:00.000Z' });
    await store.put({ ...newDraft(new Date('2026-12-02'), 'b'), title: '둘째 글', updatedAt: '2026-12-02T00:00:00.000Z' });
    render(<EditorApp store={store} initialId="a" />);
    const nav = (await screen.findAllByRole('navigation', { name: '초안 목록' }))[0];
    await within(nav).findByRole('button', { name: /^둘째 글(?! 메뉴)/ });
    fireEvent.click(within(nav).getByRole('button', { name: /^둘째 글(?! 메뉴)/ }));
    expect(await screen.findByDisplayValue('둘째 글')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/write/b');
  });
});
