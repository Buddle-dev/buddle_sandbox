/**
 * 소유자 판정 — 순수 함수. 「로그인한 사용자 id === OWNER_USER_ID」 하나뿐이다.
 * /games 목록과 /write(에디터)가 같이 쓴다. 이메일이 아니라 Supabase user id 로 비교한다 — 이메일은 공급자마다 검증 수준이 다르다.
 * 개발 서버에서만 OWNER_DEV_BYPASS=1 로 로그인 없이 열어 볼 수 있다(NODE_ENV=production 이면 무시).
 */
export interface OwnerInput {
  nodeEnv: string | undefined;
  devBypass: string | undefined;
  ownerId: string | undefined;
  sessionUserId: string | null | undefined;
}

export function ownerAccess({ nodeEnv, devBypass, ownerId, sessionUserId }: OwnerInput): boolean {
  if (nodeEnv !== 'production' && devBypass === '1') return true;
  const owner = ownerId?.trim();
  return !!owner && sessionUserId === owner;
}
