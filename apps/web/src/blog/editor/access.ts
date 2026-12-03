/**
 * 글쓰기(/write) 접근 판정 — 서버에서만.
 *
 * 열리는 조건(둘 다): BLOG_EDITOR_ENABLED=true **그리고** 로그인한 사용자 id 가 BLOG_OWNER_USER_ID 와 같다.
 * 지금은 로그인(Supabase Auth + GitHub OAuth)이 없어 getSessionUserId() 가 항상 null → 프로덕션에서 /write 는 404.
 * 개발 서버에서만 BLOG_EDITOR_DEV_BYPASS=1 로 열어 볼 수 있다(NODE_ENV=production 이면 무시).
 * 나중에 OAuth 를 붙일 때 바꿀 곳은 getSessionUserId 하나다. DB 쪽 RLS(author_id = auth.uid())가 두 번째 잠금.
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
