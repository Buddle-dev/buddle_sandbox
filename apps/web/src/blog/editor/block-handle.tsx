'use client';

import * as React from 'react';
import type { Editor } from '@tiptap/react';
import { ArrowDown, ArrowUp, Copy, GripVertical, Plus, Trash2 } from 'lucide-react';

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from '@sandbox/ui/components/dropdown-menu';
import { cn } from '@sandbox/ui/lib/utils';

import { BLOCK_TYPES, blockAt, deleteBlock, duplicateBlock, moveBlock, setBlockType } from './block-ops';

/**
 * 블록 핸들 — SCREENS.md §C: 왼쪽 -44px 에 `+` 와 `⋮⋮`(18² radius/sm bg/muted).
 * 포인터가 올라간 블록(마우스) 또는 커서가 있는 블록(키보드 · 터치)에 붙는다.
 * `+` = 아래에 빈 줄을 만들고 슬래시 메뉴를 연다. `⋮⋮` = 유형 변경 · 복제 ⌘D · 위/아래로 이동 · 삭제.
 */
export function BlockHandle({ editor, container }: { editor: Editor; container: React.RefObject<HTMLElement | null> }) {
  const [block, setBlock] = React.useState<{ pos: number; top: number } | null>(null);
  const [menuOpen, setMenuOpen] = React.useState(false);

  const locate = React.useCallback(
    (pos: number | null) => {
      const host = container.current;
      if (pos == null || !host) return setBlock(null);
      const dom = editor.view.nodeDOM(pos);
      if (!(dom instanceof HTMLElement)) return setBlock(null);
      const top = dom.getBoundingClientRect().top - host.getBoundingClientRect().top;
      setBlock({ pos, top });
    },
    [editor, container],
  );

  React.useEffect(() => {
    const host = container.current;
    if (!host) return;
    const onMove = (e: MouseEvent) => {
      if (menuOpen) return;
      const rect = editor.view.dom.getBoundingClientRect();
      // 핸들 영역(왼쪽 여백)에 있어도 같은 줄의 블록을 찾도록 x 를 본문 안쪽으로 고정
      const hit = editor.view.posAtCoords({ left: rect.left + 16, top: e.clientY });
      locate(hit ? blockAt(editor.state.doc, hit.inside >= 0 ? hit.inside : hit.pos) : null);
    };
    const onSelection = () => {
      if (!menuOpen) locate(blockAt(editor.state.doc, editor.state.selection.from));
    };
    host.addEventListener('mousemove', onMove);
    editor.on('selectionUpdate', onSelection);
    editor.on('update', onSelection);
    return () => {
      host.removeEventListener('mousemove', onMove);
      editor.off('selectionUpdate', onSelection);
      editor.off('update', onSelection);
    };
  }, [editor, container, locate, menuOpen]);

  if (!block || !editor.isEditable) return null;
  const { pos } = block;
  const node = editor.state.doc.nodeAt(pos);
  if (!node) return null;
  const index = editor.state.doc.resolve(pos).index(0);
  const last = editor.state.doc.childCount - 1;

  const addBelow = () => {
    const at = pos + node.nodeSize;
    editor.chain().insertContentAt(at, { type: 'paragraph' }).setTextSelection(at + 1).insertContent('/').focus().run();
  };

  const btn = cn(
    'focus-ring flex size-4.5 items-center justify-center rounded-sm bg-bg-muted text-fg-muted',
    'transition-colors duration-[var(--bs-motion-control)] ease-bs hover-fine:text-fg-default',
  );

  return (
    <div
      data-slot="block-handle"
      className="absolute -left-11 flex h-7 items-center gap-1"
      style={{ top: block.top }}
      onMouseDown={(e) => e.preventDefault()}
    >
      <button type="button" aria-label="아래에 블록 추가" className={btn} onClick={addBelow}>
        <Plus aria-hidden="true" className="size-3" />
      </button>
      <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
        <DropdownMenuTrigger asChild>
          <button type="button" aria-label="블록 메뉴" className={btn}>
            <GripVertical aria-hidden="true" className="size-3" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-56">
          <DropdownMenuLabel>유형 변경</DropdownMenuLabel>
          {BLOCK_TYPES.map((t) => (
            <DropdownMenuItem key={t.id} onSelect={() => setBlockType(editor, pos, t.id)}>
              <t.icon aria-hidden="true" />
              {t.label}
            </DropdownMenuItem>
          ))}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => duplicateBlock(editor, pos)}>
            <Copy aria-hidden="true" />
            복제
            <DropdownMenuShortcut>⌘D</DropdownMenuShortcut>
          </DropdownMenuItem>
          <DropdownMenuItem disabled={index === 0} onSelect={() => moveBlock(editor, pos, -1)}>
            <ArrowUp aria-hidden="true" />
            위로 이동
          </DropdownMenuItem>
          <DropdownMenuItem disabled={index === last} onSelect={() => moveBlock(editor, pos, 1)}>
            <ArrowDown aria-hidden="true" />
            아래로 이동
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="danger" onSelect={() => deleteBlock(editor, pos)}>
            <Trash2 aria-hidden="true" />
            삭제
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
