import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { canWrite } from '../../../src/blog/editor/can-write';
import { EditorLoader } from '../../../src/blog/editor/editor-loader';

/** 정적 metadata 로 두지 않는다 — 막힌 사람에게도 탭 제목 「글쓰기」가 나가 존재가 드러난다 */
export async function generateMetadata(): Promise<Metadata> {
  if (!(await canWrite())) notFound();
  return { title: '글쓰기', robots: { index: false, follow: false } };
}

/** 요청마다 판정한다(정적 생성 금지) — 접근 조건이 env · 로그인 세션에 달려 있다 */
export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id?: string[] }> };

/**
 * 글쓰기 — 소유자 전용. 지금은 로그인(OAuth)이 없어 프로덕션에서 항상 404(src/blog/editor/can-write.ts).
 * 접근이 막히면 존재 자체를 드러내지 않도록 403 대신 404 를 준다.
 */
export default async function WritePage({ params }: Props) {
  if (!(await canWrite())) notFound();
  const { id } = await params;
  return <EditorLoader id={id?.[0]} />;
}
