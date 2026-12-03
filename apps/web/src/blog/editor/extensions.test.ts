import { Editor } from '@tiptap/core';

import { baseExtensions } from './extensions';
import { filterSlash, SLASH_ITEMS } from './slash-items';

// 만든 에디터는 매 테스트 뒤에 파괴한다 — 남겨 두면 ProseMirror DOMObserver 타이머가 jsdom 이 내려간 뒤에 돌아
// "document is not defined" 가 테스트 밖에서 터진다(nx 병렬 부하에서 web:test 가 조용히 실패하던 원인)
const editors: Editor[] = [];
afterEach(() => editors.splice(0).forEach((e) => e.destroy()));
const make = (md = '') => {
  const e = new Editor({ extensions: baseExtensions(), content: md, contentType: 'markdown' });
  editors.push(e);
  return e;
};
const item = (id: string) => SLASH_ITEMS.find((i) => i.id === id)!;

describe('editor markdown round-trip', () => {
  it('keeps headings, lists, tasks, code, quotes, links and images', () => {
    const md = [
      '## 제목',
      '',
      '본문 **굵게** *기울임* `코드` [링크](https://example.com)',
      '',
      '- 하나',
      '- 둘',
      '',
      '1. 첫째',
      '',
      '- [x] 끝낸 일',
      '- [ ] 남은 일',
      '',
      '> 인용',
      '',
      '```ts',
      'const a = 1;',
      '```',
      '',
      '![그림](/blog/img/a.png)',
      '',
      '---',
    ].join('\n');
    const out = make(md).getMarkdown();
    for (const piece of ['## 제목', '**굵게**', '`코드`', '[링크](https://example.com)', '- 하나', '1. 첫째', '- [x] 끝낸 일', '- [ ] 남은 일', '> 인용', '```ts', 'const a = 1;', '![그림](/blog/img/a.png)', '---']) {
      expect(out).toContain(piece);
    }
  });
});

describe('slash items', () => {
  it('filters by korean label, english keyword and id', () => {
    expect(filterSlash('목록').map((i) => i.id)).toEqual(['bullet', 'ordered', 'task']);
    expect(filterSlash('code').map((i) => i.id)).toEqual(['code']);
    expect(filterSlash('kpt').map((i) => i.id)).toEqual(['template-kpt']);
    expect(filterSlash('')).toHaveLength(SLASH_ITEMS.length);
    expect(filterSlash('없는블록')).toEqual([]);
  });

  it('turns the current block into the chosen type', () => {
    const e = make('글');
    item('h2').run(e);
    expect(e.getMarkdown().trim()).toBe('## 글');
    item('quote').run(e);
    expect(e.getMarkdown().trim()).toBe('> ## 글');
  });

  it('deletes the typed "/query" range before applying', () => {
    const e = make('');
    e.commands.insertContent('/code');
    item('code').run(e, { from: 1, to: 6 });
    expect(e.getMarkdown().trim()).toBe('```\n\n```');
  });

  it('inserts the KPT retrospective template', () => {
    const e = make('');
    item('template-kpt').run(e);
    const out = e.getMarkdown();
    expect(out).toContain('## Keep');
    expect(out).toContain('## Problem');
    expect(out).toContain('## Try');
  });
});
