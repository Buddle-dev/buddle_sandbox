/**
 * 댓글을 켜는 서버 env. 셋 다 있어야 켜진다 — 하나라도 없으면 null(UI 는 「댓글은 곧 열려요」, API 는 503).
 * - SUPABASE_URL
 * - SUPABASE_SECRET_KEY  (sb_secret_… 또는 레거시 service_role JWT). 브라우저로 절대 보내지 않는다 — NEXT_PUBLIC_ 금지
 * - COMMENT_IP_SALT      ip 해시용 임의 문자열(16자 이상)
 */
export interface CommentsConfig {
  url: string;
  secretKey: string;
  ipSalt: string;
}

export function commentsConfig(env: Record<string, string | undefined> = process.env): CommentsConfig | null {
  const url = env.SUPABASE_URL?.trim();
  const secretKey = env.SUPABASE_SECRET_KEY?.trim();
  const ipSalt = env.COMMENT_IP_SALT?.trim();
  if (!url || !secretKey || !ipSalt || ipSalt.length < 16) return null;
  if (!/^https?:\/\//.test(url)) return null;
  return { url, secretKey, ipSalt };
}
