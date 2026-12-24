'use client';

import { useThemeMode } from '@sandbox/ui/hooks/use-theme-mode';

import { STATUS_COPY } from '../src/errors/copy';
import { ErrorStatus, type ErrorBoundaryProps } from '../src/errors/error-status';
import './globals.css';

/**
 * 루트 레이아웃까지 깨졌을 때의 마지막 화면. layout.tsx 를 통째로 대체하므로
 * 문서(html · body) · 전역 CSS · 테마를 여기서 다시 갖춘다. metadata 를 못 써서 <title> 을 직접 낸다.
 */
export default function GlobalError(props: ErrorBoundaryProps) {
  useThemeMode(); // 저장된 테마를 html[data-theme] 에 적용한다 — 레이아웃의 테마 스크립트는 여기서 돌지 않는다

  return (
    <html lang="ko" suppressHydrationWarning>
      <body className="min-h-dvh bg-bg-page font-sans text-fg-default antialiased">
        <title>{STATUS_COPY.error.title}</title>
        <main>
          <ErrorStatus {...props} />
        </main>
      </body>
    </html>
  );
}
