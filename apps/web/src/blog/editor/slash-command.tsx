'use client';

import * as React from 'react';
import { computePosition, flip, offset, shift } from '@floating-ui/dom';
import { Extension } from '@tiptap/core';
import { ReactRenderer } from '@tiptap/react';
import Suggestion, { type SuggestionKeyDownProps, type SuggestionProps } from '@tiptap/suggestion';

import { cn } from '@sandbox/ui/lib/utils';

import { filterSlash, type SlashItem } from './slash-items';

export interface SlashMenuHandle {
  onKeyDown: (e: KeyboardEvent) => boolean;
}

/**
 * 슬래시 메뉴 — SCREENS.md §C: Popover solid, 260w, 섹션 라벨(기본 블록 / 회고 템플릿) + 항목 36h
 * (아이콘 24² bg/muted + 라벨 + 오른쪽 단축 입력 Mono caption). 캐럿 아래 8px.
 * 포커스는 에디터에 남겨 두고(입력을 계속 받는다) 활성 항목만 aria-activedescendant 로 알린다.
 */
export const SlashMenu = React.forwardRef<SlashMenuHandle, { items: SlashItem[]; command: (item: SlashItem) => void }>(
  function SlashMenu({ items, command }, ref) {
    const [active, setActive] = React.useState(0);
    const listRef = React.useRef<HTMLDivElement>(null);
    const [prevItems, setPrevItems] = React.useState(items);
    if (prevItems !== items) {
      setPrevItems(items);
      setActive(0);
    }

    React.useImperativeHandle(ref, () => ({
      onKeyDown(e) {
        if (!items.length) return false;
        if (e.key === 'ArrowDown') {
          setActive((i) => (i + 1) % items.length);
          return true;
        }
        if (e.key === 'ArrowUp') {
          setActive((i) => (i - 1 + items.length) % items.length);
          return true;
        }
        if (e.key === 'Enter') {
          command(items[active]);
          return true;
        }
        return false;
      },
    }));

    React.useEffect(() => {
      listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' });
    }, [active]);

    if (!items.length) {
      return <div className="glass-solid w-65 rounded-md p-3 text-body-sm text-fg-muted">맞는 블록이 없어요.</div>;
    }

    const sections = [...new Set(items.map((i) => i.section))];
    return (
      <div
        ref={listRef}
        role="listbox"
        aria-label="블록 고르기"
        aria-activedescendant={`slash-${items[active]?.id}`}
        className="glass-solid max-h-80 w-65 overflow-y-auto rounded-md p-1"
      >
        {sections.map((section) => (
          <div key={section} role="group" aria-label={section}>
            <p className="px-2 pt-2 pb-1 text-caption text-fg-muted">{section}</p>
            {items.map((item, index) =>
              item.section !== section ? null : (
                <div
                  key={item.id}
                  id={`slash-${item.id}`}
                  role="option"
                  aria-selected={index === active}
                  data-index={index}
                  // mousedown 에서 막아야 에디터 포커스(캐럿)가 유지된다
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => command(item)}
                  onMouseEnter={() => setActive(index)}
                  className={cn(
                    'flex h-9 cursor-pointer items-center gap-2.5 rounded-sm px-2 text-body-sm text-fg-default',
                    'transition-colors duration-[var(--bs-motion-control)] ease-bs',
                    index === active && 'bg-accent-subtle-bg',
                  )}
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-sm bg-bg-muted">
                    <item.icon aria-hidden="true" className="size-3.5 text-fg-muted" />
                  </span>
                  <span className="flex-1 truncate">{item.label}</span>
                  {item.hint && <span className="font-mono text-caption text-fg-muted">{item.hint}</span>}
                </div>
              ),
            )}
          </div>
        ))}
      </div>
    );
  },
);

/** 캐럿 위치(clientRect)에 메뉴를 띄운다 — 아래 8px, 화면 밖이면 뒤집기 · 밀기 */
function place(el: HTMLElement, rect: (() => DOMRect | null) | null | undefined) {
  if (!rect) return;
  const virtual = { getBoundingClientRect: () => rect() ?? new DOMRect() };
  void computePosition(virtual, el, { placement: 'bottom-start', strategy: 'fixed', middleware: [offset(8), flip(), shift({ padding: 8 })] }).then(
    ({ x, y }) => {
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
    },
  );
}

/**
 * '/' 로 여는 블록 메뉴. 코드 블록 안에서는 열지 않는다(코드에 / 를 쓴다).
 */
export const SlashCommand = Extension.create({
  name: 'slashCommand',
  addProseMirrorPlugins() {
    return [
      Suggestion<SlashItem, SlashItem>({
        editor: this.editor,
        char: '/',
        allow: ({ state, range }) => !state.doc.resolve(range.from).parent.type.spec.code,
        items: ({ query }) => filterSlash(query),
        command: ({ editor, range, props }) => props.run(editor, range),
        render: () => {
          let renderer: ReactRenderer<SlashMenuHandle, { items: SlashItem[]; command: (item: SlashItem) => void }> | null = null;
          let el: HTMLDivElement | null = null;
          return {
            onStart(props: SuggestionProps<SlashItem, SlashItem>) {
              renderer = new ReactRenderer(SlashMenu, { props: { items: props.items, command: props.command }, editor: props.editor });
              el = document.createElement('div');
              el.style.position = 'fixed';
              el.style.zIndex = '60';
              el.dataset.slot = 'slash-menu';
              el.appendChild(renderer.element);
              document.body.appendChild(el);
              place(el, props.clientRect);
            },
            onUpdate(props: SuggestionProps<SlashItem, SlashItem>) {
              renderer?.updateProps({ items: props.items, command: props.command });
              if (el) place(el, props.clientRect);
            },
            onKeyDown({ event }: SuggestionKeyDownProps) {
              if (event.key === 'Escape') {
                el?.remove();
                return true;
              }
              return renderer?.ref?.onKeyDown(event) ?? false;
            },
            onExit() {
              renderer?.destroy();
              el?.remove();
              renderer = null;
              el = null;
            },
          };
        },
      }),
    ];
  },
});
