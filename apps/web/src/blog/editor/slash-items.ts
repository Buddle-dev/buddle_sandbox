import type { Editor, Range } from '@tiptap/core';
import {
  CheckSquare,
  Code2,
  Heading2,
  Heading3,
  Heading4,
  ImageIcon,
  List,
  ListOrdered,
  type LucideIcon,
  Minus,
  NotebookPen,
  Pilcrow,
  Quote,
} from 'lucide-react';

import { TEMPLATES } from './templates';

export interface SlashItem {
  id: string;
  label: string;
  section: '기본 블록' | '회고 템플릿';
  icon: LucideIcon;
  /** 검색어(한 · 영) */
  keywords: string[];
  /** 마크다운 단축 입력 — 메뉴 오른쪽에 고정폭으로 보여 준다 */
  hint?: string;
  run: (editor: Editor, range?: Range) => void;
}

/** 슬래시로 입력한 "/검색어" 를 지우고 시작한다 */
const at = (editor: Editor, range?: Range) => (range ? editor.chain().focus().deleteRange(range) : editor.chain().focus());

export const SLASH_ITEMS: SlashItem[] = [
  { id: 'paragraph', label: '본문', section: '기본 블록', icon: Pilcrow, keywords: ['text', 'p', '텍스트'], run: (e, r) => at(e, r).setParagraph().run() },
  { id: 'h2', label: '제목 1', section: '기본 블록', icon: Heading2, keywords: ['h2', 'heading', '헤딩'], hint: '##', run: (e, r) => at(e, r).setHeading({ level: 2 }).run() },
  { id: 'h3', label: '제목 2', section: '기본 블록', icon: Heading3, keywords: ['h3', 'heading', '헤딩'], hint: '###', run: (e, r) => at(e, r).setHeading({ level: 3 }).run() },
  { id: 'h4', label: '제목 3', section: '기본 블록', icon: Heading4, keywords: ['h4', 'heading', '헤딩'], hint: '####', run: (e, r) => at(e, r).setHeading({ level: 4 }).run() },
  { id: 'bullet', label: '글머리 목록', section: '기본 블록', icon: List, keywords: ['ul', 'list', '리스트'], hint: '-', run: (e, r) => at(e, r).toggleBulletList().run() },
  { id: 'ordered', label: '번호 목록', section: '기본 블록', icon: ListOrdered, keywords: ['ol', 'number', '숫자'], hint: '1.', run: (e, r) => at(e, r).toggleOrderedList().run() },
  { id: 'task', label: '할 일 목록', section: '기본 블록', icon: CheckSquare, keywords: ['todo', 'task', 'check', '체크'], hint: '[ ]', run: (e, r) => at(e, r).toggleTaskList().run() },
  { id: 'quote', label: '인용', section: '기본 블록', icon: Quote, keywords: ['quote', 'blockquote'], hint: '>', run: (e, r) => at(e, r).toggleBlockquote().run() },
  { id: 'code', label: '코드 블록', section: '기본 블록', icon: Code2, keywords: ['code', 'pre', '코드'], hint: '```', run: (e, r) => at(e, r).toggleCodeBlock().run() },
  { id: 'divider', label: '구분선', section: '기본 블록', icon: Minus, keywords: ['hr', 'divider', 'line', '선'], hint: '---', run: (e, r) => at(e, r).setHorizontalRule().run() },
  {
    id: 'image',
    label: '이미지',
    section: '기본 블록',
    icon: ImageIcon,
    keywords: ['img', 'image', 'picture', '사진'],
    // 업로드(Supabase Storage)는 백엔드를 붙일 때. 지금은 같은 출처 경로(/blog/img/…)나 주소를 넣는다
    run: (e, r) => {
      const src = typeof window !== 'undefined' ? window.prompt('이미지 주소 (예: /blog/img/파일.png)') : null;
      const chain = at(e, r);
      if (src?.trim()) chain.setImage({ src: src.trim() }).run();
      else chain.run();
    },
  },
  ...TEMPLATES.map<SlashItem>((t) => ({
    id: `template-${t.id}`,
    label: t.label,
    section: '회고 템플릿',
    icon: NotebookPen,
    keywords: ['template', '템플릿', t.id],
    run: (e, r) => at(e, r).insertContent(t.markdown, { contentType: 'markdown' }).run(),
  })),
];

export function filterSlash(query: string, items: SlashItem[] = SLASH_ITEMS): SlashItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((i) => [i.label, i.id, ...i.keywords].some((s) => s.toLowerCase().includes(q)));
}
