'use client';

import { Button } from '@sandbox/ui/components/button';

import { LANDING } from '../landing/content/landing';
import { STATUS_COPY, errorMailto } from './copy';
import { StatusPage } from './status-page';

/** Next 오류 경계가 넘기는 값. 클라이언트에서 던진 값은 Error 가 아닐 수 있다 */
export type ErrorBoundaryProps = { error: unknown; retry: () => void };

/** 서버 로그와 짝을 맞추는 코드(error.digest). 내부 메시지는 화면에 내지 않는다 */
function digestOf(error: unknown): string | undefined {
  const digest = error instanceof Error && 'digest' in error ? error.digest : undefined;
  return typeof digest === 'string' && digest ? digest : undefined;
}

/** 500 화면 본문 — app/error(헤더 안)와 app/global-error(문서 전체)가 함께 쓴다. 콘솔 기록은 Next 가 이미 한다. */
export function ErrorStatus({ error, retry }: ErrorBoundaryProps) {
  const c = STATUS_COPY.error;
  const digest = digestOf(error);

  return (
    <StatusPage
      image={c.image}
      title={c.title}
      description={c.description}
      actions={
        <>
          <Button asChild>
            <a href={errorMailto(digest)}>{c.mail}</a>
          </Button>
          <Button variant="outline" onClick={() => retry()}>
            {c.retry}
          </Button>
          {/* 라우터 Link 가 아니라 새로 불러오기 — 깨진 클라이언트 상태를 버린다 */}
          <Button asChild variant="ghost">
            <a href="/">{STATUS_COPY.home}</a>
          </Button>
        </>
      }
      footnote={
        <>
          {/* 메일 앱이 없는 사람은 주소를 복사한다 — 본문 선택은 기본으로 막혀 있다(globals.css) */}
          <span data-selectable>{LANDING.contact.email}</span>
          <span data-selectable>{digest ? `${c.code} · ${digest}` : c.code}</span>
        </>
      }
    />
  );
}
