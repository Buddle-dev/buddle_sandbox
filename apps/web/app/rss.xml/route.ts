import { posts } from '../../src/blog/posts';
import { buildRss } from '../../src/seo/rss';

/** 빌드 때 한 번 만든다 — 글은 저장소의 .md 라 배포마다 바뀐다 */
export const dynamic = 'force-static';

export async function GET() {
  return new Response(buildRss(await posts.list()), {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
