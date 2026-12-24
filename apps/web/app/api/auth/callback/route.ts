import { NextResponse } from 'next/server';

import { safeNext } from '../../../../src/auth/safe-next';
import { authClient } from '../../../../src/auth/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/auth/callback?code=…&next=… — Google → Supabase 를 거쳐 돌아오는 곳.
 * code 를 세션으로 바꿔 쿠키에 싣고 next 로 보낸다. next 는 사이트 안 경로만(safeNext).
 * 누가 로그인했는지는 여기서 따지지 않는다 — 소유자가 아니면 도착한 화면이 404 를 준다.
 */
export async function GET(req: Request) {
  const client = await authClient();
  if (!client) return new NextResponse(null, { status: 404 });
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  if (!code) return fail(url, url.searchParams.get('error_code') ?? url.searchParams.get('error') ?? 'no_code');
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) return fail(url, (error as { code?: string }).code ?? error.name ?? 'exchange_failed');
  return NextResponse.redirect(new URL(safeNext(url.searchParams.get('next')), url.origin), 303);
}

/**
 * 실패 이유를 서버 로그에 한 단어로 남긴다 — 화면은 「로그인을 끝내지 못했어요」 한 줄뿐이라 로그가 없으면 원인을 가를 수 없다.
 * code · 토큰 · 이메일 · 설명문은 남기지 않는다. 쿼리에서 온 값이라 식별자 모양만 통과시킨다.
 */
function fail(url: URL, reason: string) {
  console.error(`auth callback 실패: ${/^[\w.-]{1,64}$/.test(reason) ? reason : 'unknown'}`);
  return NextResponse.redirect(new URL('/login?error=callback', url.origin), 303);
}
