import { posts } from '../../src/blog/posts';
import { buildLlmsTxt } from '../../src/seo/llms';

/** AI 답변 엔진용 사이트 요약(llmstxt.org). 빌드 때 한 번 만든다 */
export const dynamic = 'force-static';

export async function GET() {
  return new Response(buildLlmsTxt(await posts.list()), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
}
