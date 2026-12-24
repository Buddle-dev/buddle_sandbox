import 'server-only';

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

import { authConfig, SESSION_COOKIE_PREFIX, sessionCookieOptions } from './config';
import { ownerAccess } from './owner';

/**
 * 요청의 쿠키에 묶인 Supabase 클라이언트(publishable 키). 로그인이 꺼져 있으면(env 없음) null.
 * Route Handler 에서는 쿠키를 쓸 수 있고, 서버 컴포넌트에서는 못 쓴다 — 그때 토큰 갱신은 proxy.ts 가 맡는다.
 */
export async function authClient() {
  const cfg = authConfig();
  if (!cfg) return null;
  const store = await cookies();
  return createServerClient(cfg.url, cfg.publishableKey, {
    cookieOptions: sessionCookieOptions(),
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // 서버 컴포넌트 렌더 중 — 쿠키를 쓸 수 없다. proxy.ts 가 같은 요청에서 이미 갱신했다
        }
      },
    },
  });
}

/**
 * 로그인한 사용자의 Supabase user id. 없으면 null.
 * getSession() 이 아니라 getUser() 다 — 쿠키의 JWT 를 믿지 않고 인증 서버에 확인한다.
 */
export async function getSessionUserId(): Promise<string | null> {
  if (!authConfig()) return null;
  const store = await cookies();
  if (!store.getAll().some((c) => c.name.startsWith(SESSION_COOKIE_PREFIX))) return null;
  try {
    const client = await authClient();
    const { data, error } = (await client?.auth.getUser()) ?? { data: { user: null }, error: null };
    return error ? null : (data.user?.id ?? null);
  } catch {
    return null;
  }
}

/** 소유자인가 — /games 목록이 렌더 전에 부른다. false 면 notFound() */
export async function isOwner(): Promise<boolean> {
  const input = { nodeEnv: process.env.NODE_ENV, devBypass: process.env.OWNER_DEV_BYPASS, ownerId: process.env.OWNER_USER_ID };
  if (ownerAccess({ ...input, sessionUserId: null })) return true;
  if (!input.ownerId?.trim()) return false;
  return ownerAccess({ ...input, sessionUserId: await getSessionUserId() });
}
