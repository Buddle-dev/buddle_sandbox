import { NextResponse } from 'next/server';

import { authClient } from '../../../../src/auth/session';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** POST /api/auth/logout — 세션을 지우고 홈으로. 다른 사이트가 보낸 요청은 받지 않는다(강제 로그아웃 방지) */
export async function POST(req: Request) {
  if (req.headers.get('sec-fetch-site') === 'cross-site') return new NextResponse(null, { status: 403 });
  const client = await authClient();
  if (!client) return new NextResponse(null, { status: 404 });
  await client.auth.signOut();
  return NextResponse.redirect(new URL('/', req.url), 303);
}
