import type { Metadata } from 'next';
import Link from 'next/link';

import { Button } from '@sandbox/ui/components/button';

import { STATUS_COPY } from '../src/errors/copy';
import { StatusPage } from '../src/errors/status-page';

export const metadata: Metadata = { title: '없는 페이지' };

/**
 * 없는 주소 전부 + 각 페이지의 notFound(). 숨긴 화면도 같은 문구다(이유는 src/errors/copy.ts).
 * Next 가 이 파일을 모든 페이지에 함께 싣는다 — 클라이언트 컴포넌트를 늘리지 않는다.
 */
export default function NotFound() {
  const c = STATUS_COPY.notFound;
  return (
    <StatusPage
      image={c.image}
      title={c.title}
      description={c.description}
      actions={
        <>
          <Button asChild>
            <Link href="/">{STATUS_COPY.home}</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/blog">{c.blog}</Link>
          </Button>
        </>
      }
      footnote={<span>{c.code}</span>}
    />
  );
}
