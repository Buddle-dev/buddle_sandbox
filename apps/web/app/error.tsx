'use client';

import { ErrorStatus, type ErrorBoundaryProps } from '../src/errors/error-status';

/** 페이지를 그리다 난 오류 — 헤더 · 메뉴는 남고 본문만 바뀐다. */
export default function ErrorPage(props: ErrorBoundaryProps) {
  return <ErrorStatus {...props} />;
}
