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
  if (!code) return NextResponse.redirect(new URL('/login?error=callback', url.origin), 303);
  const { error } = await client.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL('/login?error=callback', url.origin), 303);
  return NextResponse.redirect(new URL(safeNext(url.searchParams.get('next')), url.origin), 303);
}
