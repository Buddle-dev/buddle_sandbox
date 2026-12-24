import { NextResponse } from 'next/server';

import { safeNext } from '../../../../src/auth/safe-next';
import { authClient } from '../../../../src/auth/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * GET /api/auth/login?next=/games — Google 로그인 시작.
 * Supabase 가 만든 Google 동의 화면 주소로 보낸다. PKCE 검증값은 이 응답의 쿠키에 실린다.
 * 로그인이 꺼져 있으면(env 없음) 404.
 */
export async function GET(req: Request) {
  const client = await authClient();
  if (!client) return new NextResponse(null, { status: 404 });
  const url = new URL(req.url);
  const next = safeNext(url.searchParams.get('next'));
  // 돌아올 주소는 Supabase 대시보드의 Redirect URLs 허용 목록에 있어야 한다 — 없으면 Supabase 가 거절한다
  const redirectTo = `${url.origin}/api/auth/callback?next=${encodeURIComponent(next)}`;
  // select_account — 계정 선택 화면을 매번 띄운다. 다른 계정으로 들어갔을 때 로그아웃 후 다시 고를 수 있어야 한다
  const { data, error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  });
  if (error || !data.url) return NextResponse.redirect(new URL('/login?error=start', url.origin), 303);
  return NextResponse.redirect(data.url, 303);
}
