import type { ComponentProps, ReactNode } from 'react';
import { Fragment, jsx, jsxs } from 'react/jsx-runtime';
import rehypeShiki from '@shikijs/rehype';
import type { Element, Root } from 'hast';
import { toJsxRuntime } from 'hast-util-to-jsx-runtime';
import { toString } from 'hast-util-to-string';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import rehypeSlug from 'rehype-slug';
import remarkGfm from 'remark-gfm';
import remarkParse from 'remark-parse';
import remarkRehype from 'remark-rehype';
import { createCssVariablesTheme } from 'shiki';
import { unified } from 'unified';
import { visit } from 'unist-util-visit';

export interface TocItem {
  id: string;
  text: string;
  depth: 2 | 3;
}

/**
 * 색을 hex 로 박지 않는 shiki 테마 — 토큰 색은 globals.css 의 --shiki-* 가 디자인 토큰에 묶는다(라이트/다크 자동).
 */
const theme = createCssVariablesTheme({ name: 'bs-tokens', variablePrefix: '--shiki-', fontStyle: true });

/** velog 글에 쓰인 비표준 언어 이름 */
const LANG_ALIAS: Record<string, string> = { terminal: 'bash', react: 'jsx', shell: 'bash', sh: 'bash', node: 'js' };

/** 본문 제목은 페이지 h1(글 제목) 아래로 — h1 이 있으면 모든 제목을 한 단계 내린다 */
function rehypeDemoteHeadings() {
  return (tree: Root) => {
    let hasH1 = false;
    visit(tree, 'element', (n: Element) => {
      if (n.tagName === 'h1') hasH1 = true;
    });
    if (!hasH1) return;
    visit(tree, 'element', (n: Element) => {
      const m = /^h([1-6])$/.exec(n.tagName);
      if (m) n.tagName = `h${Math.min(6, Number(m[1]) + 1)}`;
    });
  };
}

function rehypeCollectToc(out: TocItem[]) {
  return () => (tree: Root) => {
    visit(tree, 'element', (n: Element) => {
      if ((n.tagName === 'h2' || n.tagName === 'h3') && typeof n.properties.id === 'string') {
        out.push({ id: n.properties.id, text: toString(n).trim(), depth: n.tagName === 'h2' ? 2 : 3 });
      }
    });
  };
}

/**
 * GitHub 스키마 그대로 + 접두사 없음. 기본값(user-content-)은 본문 앵커 링크(#제목)까지 바꿔 목차 · 앵커가 깨진다.
 * 본문 작성자는 나 하나라 DOM clobbering 위험보다 앵커 호환이 중요하다. 댓글은 이 파이프라인을 쓰지 않는다(평문).
 */
const SANITIZE = { ...defaultSchema, clobberPrefix: '' };

const isExternal = (href?: string) => !!href && /^https?:\/\//i.test(href);

const components = {
  a: ({ href, ...rest }: ComponentProps<'a'>) =>
    isExternal(href) ? <a href={href} target="_blank" rel="noopener noreferrer" {...rest} /> : <a href={href} {...rest} />,
  img: ({ alt, ...rest }: ComponentProps<'img'>) => <img alt={alt ?? ''} loading="lazy" decoding="async" {...rest} />,
};

/**
 * 마크다운 → React 노드 + 목차. 서버(빌드 시)에서만 부른다.
 * raw HTML 은 허용하되 sanitize(GitHub 스키마)로 script · on* · style 을 걷어낸다 — 하이라이트는 그 뒤라서 shiki 의 style 은 남는다.
 */
export async function renderMarkdown(markdown: string): Promise<{ content: ReactNode; toc: TocItem[] }> {
  const toc: TocItem[] = [];
  const processor = unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw)
    .use(rehypeSanitize, SANITIZE)
    .use(rehypeDemoteHeadings)
    .use(rehypeSlug)
    .use(rehypeCollectToc(toc))
    .use(rehypeShiki, {
      theme,
      lazy: true,
      langAlias: LANG_ALIAS,
      fallbackLanguage: 'text',
      transformers: [
        {
          pre(node) {
            node.properties['data-lang'] = LANG_ALIAS[this.options.lang] ?? this.options.lang;
          },
        },
      ],
    });
  const tree = (await processor.run(processor.parse(markdown))) as Root;
  const content = toJsxRuntime(tree, { Fragment, jsx, jsxs, components });
  return { content, toc };
}
