/**
 * 글쓰기(/write) 접근 판정 — 서버에서만.
 *
 * 열리는 조건(둘 다): BLOG_EDITOR_ENABLED=true **그리고** 로그인한 사용자 id 가 OWNER_USER_ID 와 같다.
 * 로그인은 Supabase Auth + Google(src/auth/). 로그인 env 가 없으면 getSessionUserId() 가 null → /write 는 404.
 * 개발 서버에서만 BLOG_EDITOR_DEV_BYPASS=1 로 열어 볼 수 있다(NODE_ENV=production 이면 무시).
 * 소유자 id 는 /games 목록과 같은 OWNER_USER_ID 다. DB 쪽 RLS(author_id = auth.uid())가 두 번째 잠금.
 */
export interface AccessInput {
  nodeEnv: string | undefined;
  enabled: string | undefined;
  devBypass: string | undefined;
  ownerId: string | undefined;
  sessionUserId: string | null | undefined;
}

export function editorAccess({ nodeEnv, enabled, devBypass, ownerId, sessionUserId }: AccessInput): boolean {
  if (nodeEnv !== 'production' && devBypass === '1') return true;
  return enabled === 'true' && !!ownerId && sessionUserId === ownerId;
}
