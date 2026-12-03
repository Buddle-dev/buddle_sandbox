import 'server-only';

import { editorAccess } from './access';

/** 자리표시 — OAuth 연동 전까지 로그인한 사용자는 없다 */
export async function getSessionUserId(): Promise<string | null> {
  return null;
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
