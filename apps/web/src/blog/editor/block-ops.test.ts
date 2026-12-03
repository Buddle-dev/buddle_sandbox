import { Editor } from '@tiptap/core';

import { blockAt, deleteBlock, duplicateBlock, moveBlock, setBlockType } from './block-ops';
import { baseExtensions } from './extensions';

// 만든 에디터는 매 테스트 뒤에 파괴한다 — 남겨 두면 ProseMirror DOMObserver 타이머가 jsdom 이 내려간 뒤에 돌아
// "document is not defined" 가 테스트 밖에서 터진다(nx 병렬 부하에서 web:test 가 조용히 실패하던 원인)
const editors: Editor[] = [];
afterEach(() => editors.splice(0).forEach((e) => e.destroy()));
const make = (md: string) => {
  const e = new Editor({ extensions: baseExtensions(), content: md, contentType: 'markdown' });
  editors.push(e);
  return e;
};
const md = (e: Editor) => e.getMarkdown().trim();
/** n 번째(0부터) 최상위 블록의 시작 위치 */
const posOf = (e: Editor, n: number) => {
  let pos = 0;
  for (let i = 0; i < n; i++) pos += e.state.doc.child(i).nodeSize;
  return pos;
};

describe('block ops (top-level blocks)', () => {
  it('blockAt resolves any inner position to its top-level block start', () => {
    const e = make('첫째\n\n- 둘째');
    expect(blockAt(e.state.doc, 2)).toBe(0);
    expect(blockAt(e.state.doc, posOf(e, 1) + 3)).toBe(posOf(e, 1));
  });

  it('duplicates a block right after itself', () => {
    const e = make('A\n\nB');
    duplicateBlock(e, posOf(e, 0));
    expect(md(e)).toBe('A\n\nA\n\nB');
  });

  it('moves a block up and down, no-op at the edges', () => {
    const e = make('A\n\nB\n\nC');
    moveBlock(e, posOf(e, 2), -1);
    expect(md(e)).toBe('A\n\nC\n\nB');
    moveBlock(e, posOf(e, 0), -1);
    expect(md(e)).toBe('A\n\nC\n\nB');
    moveBlock(e, posOf(e, 0), 1);
    expect(md(e)).toBe('C\n\nA\n\nB');
    moveBlock(e, posOf(e, 2), 1);
    expect(md(e)).toBe('C\n\nA\n\nB');
  });

  it('deletes a block', () => {
    const e = make('A\n\nB');
    deleteBlock(e, posOf(e, 0));
    expect(md(e)).toBe('B');
  });

  it('changes the block type via a slash item id', () => {
    const e = make('A\n\nB');
    setBlockType(e, posOf(e, 1), 'h3');
    expect(md(e)).toBe('A\n\n### B');
  });
});
