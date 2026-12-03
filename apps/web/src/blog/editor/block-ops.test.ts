import { Editor } from '@tiptap/core';

import { blockAt, deleteBlock, duplicateBlock, moveBlock, setBlockType } from './block-ops';
import { baseExtensions } from './extensions';

const make = (md: string) => new Editor({ extensions: baseExtensions(), content: md, contentType: 'markdown' });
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
