'use client';

import * as React from 'react';

import { cn } from '@sandbox/ui/lib/utils';

import type { TocItem } from './render';

/**
 * 글 목차 — expanded 이상에서 오른쪽에 붙는다. 지금 읽는 절을 표시한다(IntersectionObserver, 화면 위 30% 선).
 * 스크롤은 브라우저 앵커 이동(scroll-behavior: smooth)에 맡긴다.
 */
export function Toc({ items }: { items: TocItem[] }) {
  const [active, setActive] = React.useState<string | null>(null);

  React.useEffect(() => {
    const heads = items.map((i) => document.getElementById(i.id)).filter((el): el is HTMLElement => !!el);
    if (!heads.length || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const top = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (top) setActive(top.target.id);
      },
      { rootMargin: '0px 0px -70% 0px' },
    );
    heads.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [items]);

  return (
    <nav aria-label="목차" className="sticky top-28 flex flex-col gap-3">
      <p className="font-mono text-caption uppercase tracking-wider text-fg-muted">목차</p>
      <ol className="flex flex-col gap-2 border-l border-border-default">
        {items.map((i) => (
          <li key={i.id} className="list-none">
            <a
              href={`#${i.id}`}
              aria-current={active === i.id ? 'location' : undefined}
              className={cn(
                'focus-ring -ml-px block rounded-sm border-l-2 py-0.5 text-body-sm underline-offset-4',
                'transition-colors duration-[var(--bs-motion-control)] ease-bs',
                i.depth === 3 ? 'pl-6' : 'pl-3',
                active === i.id ? 'border-accent-default text-fg-default' : 'border-transparent text-fg-muted hover-fine:text-fg-default',
              )}
            >
              {i.text}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
