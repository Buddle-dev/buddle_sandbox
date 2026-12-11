import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { LANDING } from './content/landing';
import { Landing } from './landing';

vi.mock('./three/hero-canvas', () => ({ HeroCanvas: () => null }));
vi.mock('./scroll/scroll-driver', () => ({ ScrollDriver: () => null }));

// 브라우저처럼 IntersectionObserver 가 있는 환경 — 폴백(즉시 렌더)에 기대지 않는다
beforeEach(() => {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  return () => vi.unstubAllGlobals();
});

/**
 * 서버 HTML 에 섹션 본문이 실려야 한다 — JS 를 돌리지 않는 크롤러(네이버 Yeti · Bing · GPTBot · ClaudeBot 등)는
 * 클라이언트가 나중에 채우는 내용을 보지 못한다(2026-12-03, 실측: 랜딩 HTML 본문 1,336자 · 섹션 제목만).
 */
describe('Landing — SSR 본문', () => {
  it('경력 · 문의 본문이 서버 렌더 결과에 있다', () => {
    const html = renderToString(<Landing />);
    const career = LANDING.career.items[0];
    expect(html).toContain(career.period);
    expect(html).toContain(career.bullets[0]);
    expect(html).toContain(LANDING.contact.email);
  });

  it('섹션마다 본문이 있다 — 제목 · 리드 문장(header)을 빼고도 글이 남는다', () => {
    const doc = new DOMParser().parseFromString(renderToString(<Landing />), 'text/html');
    for (const s of LANDING.about.stats) expect(doc.body.textContent).toContain(s.label);
    for (const section of doc.querySelectorAll('section[data-section]')) {
      const head = section.querySelector('header') ?? section.querySelector('h1, h2');
      const body = (section.textContent ?? '').replace(head?.textContent ?? '', '').trim();
      expect(body.length, `#${section.id} 본문`).toBeGreaterThan(20);
    }
  });
});
