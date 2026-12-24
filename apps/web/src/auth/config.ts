/**
 * 로그인(Supabase Auth + Google)을 켜는 서버 env. 둘 다 있어야 켜진다 — 없으면 null(/login · /api/auth/* 는 404).
 * - SUPABASE_URL              댓글과 같은 프로젝트
 * - SUPABASE_PUBLISHABLE_KEY  sb_publishable_… (또는 레거시 anon JWT). 세션 쿠키를 다루는 클라이언트는 이 키만 쓴다
 *
 * secret 키(sb_secret_…)는 RLS 를 건너뛰므로 사용자 세션과 섞지 않는다 — 잘못 넣으면 꺼진 것으로 본다.
 * 브라우저는 Supabase 를 직접 부르지 않는다(전부 Route Handler 경유) → NEXT_PUBLIC_ 을 붙이지 않는다.
 */
export interface AuthConfig {
  url: string;
  publishableKey: string;
}

export function authConfig(env: Record<string, string | undefined> = process.env): AuthConfig | null {
  const url = env.SUPABASE_URL?.trim();
  const publishableKey = env.SUPABASE_PUBLISHABLE_KEY?.trim();
  if (!url || !publishableKey) return null;
  if (!/^https?:\/\//.test(url)) return null;
  if (publishableKey.startsWith('sb_secret_')) return null;
  return { url, publishableKey };
}

/** Supabase 세션 쿠키의 이름 접두사(sb-<ref>-auth-token). 쿠키가 없으면 인증 서버를 부르지 않는다 */
export const SESSION_COOKIE_PREFIX = 'sb-';

/**
 * 세션 쿠키 옵션. 브라우저 JS 가 Supabase 를 직접 부르지 않으므로 httpOnly 로 잠근다(XSS 로 토큰을 못 읽는다).
 * sameSite lax — Google 에서 돌아오는 최상위 이동에는 실리고, 다른 사이트의 POST 에는 실리지 않는다.
 */
export function sessionCookieOptions(nodeEnv: string | undefined = process.env.NODE_ENV) {
  return { httpOnly: true, secure: nodeEnv === 'production', sameSite: 'lax' as const, path: '/' };
}
