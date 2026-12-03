import type { AnyExtension } from '@tiptap/core';
import { CodeBlockLowlight } from '@tiptap/extension-code-block-lowlight';
import { Image } from '@tiptap/extension-image';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import { Markdown } from '@tiptap/markdown';
import { StarterKit } from '@tiptap/starter-kit';
import { common, createLowlight } from 'lowlight';

const lowlight = createLowlight(common);

/**
 * 에디터 확장 묶음(PROMPT.md Step 2: StarterKit · Placeholder · CodeBlockLowlight · Image · TaskList + 마크다운).
 * 제목은 h2~h4 만 — 글 제목이 페이지 h1 이다(읽기 화면의 제목 내림과 같은 규칙).
 * 슬래시 명령처럼 DOM 을 띄우는 확장은 화면 쪽(editor-app)에서 덧붙인다 — 여기 묶음은 jsdom 테스트에서도 그대로 돈다.
 */
export function baseExtensions({ placeholder = "내용을 입력하거나 '/' 로 블록을 고르세요" }: { placeholder?: string } = {}): AnyExtension[] {
  return [
    StarterKit.configure({
      heading: { levels: [2, 3, 4] },
      codeBlock: false,
      link: { openOnClick: false, autolink: true, protocols: ['https', 'http', 'mailto'] },
    }),
    Placeholder.configure({ placeholder, includeChildren: false }),
    CodeBlockLowlight.configure({ lowlight, defaultLanguage: null }),
    Image.configure({ inline: false, allowBase64: false }),
    TaskList,
    TaskItem.configure({ nested: true }),
    Markdown,
  ];
}
