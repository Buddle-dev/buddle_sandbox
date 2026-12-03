import type { Editor } from '@tiptap/core';
import type { Node as PMNode } from '@tiptap/pm/model';
import { TextSelection } from '@tiptap/pm/state';

import { SLASH_ITEMS } from './slash-items';

/**
 * 블록 핸들(⋮⋮) 메뉴의 동작 — 최상위 블록 단위. pos 는 블록의 시작 위치(blockAt 결과).
 * 화면(DOM)과 분리해 headless Editor 로 테스트한다.
 */
export function blockAt(doc: PMNode, pos: number): number | null {
  const $pos = doc.resolve(Math.max(0, Math.min(pos, doc.content.size)));
  if ($pos.depth >= 1) return $pos.before(1);
  // 블록 경계(깊이 0)에 떨어진 경우 — 그 자리 다음 블록
  return $pos.nodeAfter ? pos : null;
}

export function duplicateBlock(editor: Editor, pos: number) {
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return;
  editor.view.dispatch(editor.state.tr.insert(pos + node.nodeSize, node.copy(node.content)));
}

export function moveBlock(editor: Editor, pos: number, dir: -1 | 1) {
  const { doc } = editor.state;
  const node = doc.nodeAt(pos);
  if (!node) return;
  const index = doc.resolve(pos).index(0);
  const target = index + dir;
  if (target < 0 || target >= doc.childCount) return;
  const tr = editor.state.tr.delete(pos, pos + node.nodeSize);
  const insertAt = dir === -1 ? pos - doc.child(target).nodeSize : pos + doc.child(target).nodeSize;
  tr.insert(insertAt, node);
  tr.setSelection(TextSelection.near(tr.doc.resolve(insertAt + 1)));
  editor.view.dispatch(tr.scrollIntoView());
}

export function deleteBlock(editor: Editor, pos: number) {
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return;
  editor.view.dispatch(editor.state.tr.delete(pos, pos + node.nodeSize));
}

/** 블록 안으로 커서를 옮긴 뒤 슬래시 항목과 같은 명령을 쓴다 — 유형 목록이 한 곳(SLASH_ITEMS)에만 있다 */
export function setBlockType(editor: Editor, pos: number, itemId: string) {
  const item = SLASH_ITEMS.find((i) => i.id === itemId);
  if (!item) return;
  editor.commands.setTextSelection(pos + 1);
  item.run(editor);
}

/** 블록 유형 바꾸기 메뉴에 쓰는 항목(템플릿 · 이미지 제외) */
export const BLOCK_TYPES = SLASH_ITEMS.filter((i) => i.section === '기본 블록' && i.id !== 'image');
