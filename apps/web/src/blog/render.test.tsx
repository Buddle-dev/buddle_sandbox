// @vitest-environment node
import { renderToStaticMarkup } from 'react-dom/server';

import { renderMarkdown } from './render';

const md = `# 큰 제목

## 설치 방법

### 세부 단계

| 이름 | 값 |
| --- | --- |
| a | 1 |

- [x] 끝낸 일

\`\`\`terminal
npm i react
\`\`\`

\`\`\`ts
const n: number = 1;
\`\`\`

\`\`\`nosuchlang
plain
\`\`\`

![설명](/blog/img/a.png)

[외부](https://example.com) [내부](/blog/x) [앵커](#설치-방법)

<script>alert(1)</script>
<img src="x" onerror="alert(1)">
<p style="color:red">스타일</p>
`;

describe('renderMarkdown', async () => {
  const { content, toc } = await renderMarkdown(md);
  const html = renderToStaticMarkup(<>{content}</>);

  it('demotes headings under the page title (h1 → h2) and builds a toc of h2/h3', () => {
    expect(html).not.toContain('<h1');
    expect(html).toContain('<h2 id="큰-제목">');
    expect(toc).toEqual([
      { id: '큰-제목', text: '큰 제목', depth: 2 },
      { id: '설치-방법', text: '설치 방법', depth: 3 },
    ]);
  });

  it('renders GFM tables and task lists', () => {
    expect(html).toContain('<table>');
    expect(html).toMatch(/<input[^>]*type="checkbox"[^>]*checked/);
  });

  it('highlights code with css-variable theme and aliases, falls back for unknown langs', () => {
    expect(html).toContain('class="shiki');
    expect(html).toContain('var(--shiki-');
    expect(html).toContain('data-lang="bash"');
    expect(html).toContain('plain');
  });

  it('lazy-loads images and opens only external links in a new tab', () => {
    const img = /<img[^>]*>/.exec(html)?.[0] ?? '';
    expect(img).toContain('src="/blog/img/a.png"');
    expect(img).toContain('loading="lazy"');
    expect(img).toContain('alt="설명"');
    expect(html).toMatch(/<a href="https:\/\/example.com" target="_blank" rel="noopener noreferrer">/);
    expect(html).toContain('<a href="/blog/x">');
    // micromark 가 URL 을 퍼센트 인코딩한다 — 브라우저는 조각을 디코딩해 id 와 맞춘다(HTML 표준)
    expect(html).toContain(`href="#${encodeURIComponent('설치-방법')}"`);
  });

  it('strips scripts, event handlers and inline styles from raw html', () => {
    expect(html).not.toContain('<script');
    expect(html).not.toContain('onerror');
    expect(html).not.toContain('color:red');
    expect(html).toContain('스타일');
  });
});
