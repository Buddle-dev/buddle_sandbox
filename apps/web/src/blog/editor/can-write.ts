import 'server-only';

import { editorAccess } from './access';

/** 자리표시 — OAuth 연동 전까지 로그인한 사용자는 없다 */
export async function getSessionUserId(): Promise<string | null> {
  return null;
}

/** 로그인한 사람이 실제 소유자인가 — 개발 우회 플래그를 보지 않는다(댓글 「작성자」 배지용) */
export async function isOwnerSession(): Promise<boolean> {
  return editorAccess({
    nodeEnv: 'production',
    enabled: 'true',
    devBypass: undefined,
    ownerId: process.env.BLOG_OWNER_USER_ID,
    sessionUserId: await getSessionUserId(),
  });
}

/** /write 서버 컴포넌트가 렌더 전에 부른다. false 면 notFound() */
export async function canWrite(): Promise<boolean> {
  return editorAccess({
    nodeEnv: process.env.NODE_ENV,
    enabled: process.env.BLOG_EDITOR_ENABLED,
    devBypass: process.env.BLOG_EDITOR_DEV_BYPASS,
    ownerId: process.env.BLOG_OWNER_USER_ID,
    sessionUserId: await getSessionUserId(),
  });
}
