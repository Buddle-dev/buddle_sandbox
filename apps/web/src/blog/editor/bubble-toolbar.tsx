'use client';

import * as React from 'react';
import type { Editor } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import { Bold, ChevronDown, Code, Italic, Link2, Underline } from 'lucide-react';

import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@sandbox/ui/components/dropdown-menu';
import { cn } from '@sandbox/ui/lib/utils';

import { BLOCK_TYPES } from './block-ops';

/**
 * 버블 메뉴(SCREENS.md §C 1b) — 텍스트를 고르면 반전 불투명 바(bg/inverse), 버튼 26².
 * B / I / U / 코드 / 링크 / 블록 유형 ▾. 코드 블록 안에서는 띄우지 않는다.
 */
export function BubbleToolbar({ editor }: { editor: Editor }) {
  const mark = (name: string, label: string, Icon: typeof Bold, toggle: () => void, shortcut?: string) => (
    <button
      type="button"
      aria-label={shortcut ? `${label} (${shortcut})` : label}
      aria-pressed={editor.isActive(name)}
      onClick={toggle}
      className={cn(
        'focus-ring flex size-6.5 items-center justify-center rounded-sm text-fg-inverse',
        'transition-colors duration-[var(--bs-motion-control)] ease-bs',
        editor.isActive(name) ? 'bg-fg-inverse/20' : 'hover-fine:bg-fg-inverse/10',
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
    </button>
  );

  const setLink = () => {
    const prev = editor.getAttributes('link').href as string | undefined;
    const href = window.prompt('링크 주소', prev ?? 'https://');
    if (href === null) return;
    if (!href.trim()) editor.chain().focus().extendMarkRange('link').unsetLink().run();
    else editor.chain().focus().extendMarkRange('link').setLink({ href: href.trim() }).run();
  };

  const current = BLOCK_TYPES.find((t) =>
    t.id.startsWith('h') ? editor.isActive('heading', { level: Number(t.id.slice(1)) }) : t.id === 'paragraph' ? editor.isActive('paragraph') : false,
  );

  return (
    <BubbleMenu
      editor={editor}
      shouldShow={({ editor: e, state }) => !state.selection.empty && !e.isActive('codeBlock') && !e.isActive('image')}
      className="flex items-center gap-0.5 rounded-md bg-bg-inverse p-1 shadow-lg"
      aria-label="서식"
      role="toolbar"
    >
      {mark('bold', '굵게', Bold, () => editor.chain().focus().toggleBold().run(), '⌘B')}
      {mark('italic', '기울임', Italic, () => editor.chain().focus().toggleItalic().run(), '⌘I')}
      {mark('underline', '밑줄', Underline, () => editor.chain().focus().toggleUnderline().run(), '⌘U')}
      {mark('code', '인라인 코드', Code, () => editor.chain().focus().toggleCode().run(), '⌘E')}
      {mark('link', '링크', Link2, setLink)}
      <span aria-hidden="true" className="mx-1 h-4 w-px bg-fg-inverse/30" />
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="focus-ring flex h-6.5 items-center gap-1 rounded-sm px-2 text-caption text-fg-inverse transition-colors duration-[var(--bs-motion-control)] ease-bs hover-fine:bg-fg-inverse/10"
          >
            {current?.label ?? '블록 유형'}
            <ChevronDown aria-hidden="true" className="size-3" />
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {BLOCK_TYPES.map((t) => (
            <DropdownMenuItem key={t.id} onSelect={() => t.run(editor)}>
              <t.icon aria-hidden="true" />
              {t.label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </BubbleMenu>
  );
}
