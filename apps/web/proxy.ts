import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

import { authConfig, SESSION_COOKIE_PREFIX, sessionCookieOptions } from './src/auth/config';

/**
 * 세션 쿠키 갱신 — 서버 컴포넌트는 쿠키를 쓸 수 없어서, 만료된 액세스 토큰(1시간)을 여기서 새로 받아 응답 쿠키에 싣는다.
 * 접근 판정은 여기서 하지 않는다(각 페이지가 isOwner() 로 한다). 여기는 갱신만.
 *
 * matcher 를 소유자 전용 화면으로만 좁혔다 — 랜딩 · 블로그(정적 프리렌더)와 게임 파일(/games/<id>/…)은 이 함수를 지나지 않는다.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const cfg = authConfig();
  if (!cfg || !request.cookies.getAll().some((c) => c.name.startsWith(SESSION_COOKIE_PREFIX))) return response;

  const supabase = createServerClient(cfg.url, cfg.publishableKey, {
    cookieOptions: sessionCookieOptions(),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) response.cookies.set(name, value, options);
      },
    },
  });
  try {
    await supabase.auth.getUser();
  } catch {
    // 인증 서버가 응답하지 않아도 페이지는 그린다 — 판정 쪽이 비로그인으로 처리한다
  }
  return response;
}

export const config = { matcher: ['/games', '/write/:path*', '/login'] };
