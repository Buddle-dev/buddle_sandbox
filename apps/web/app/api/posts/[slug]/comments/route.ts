import {
  commentsService,
  decodeSlug,
  jsonBody,
  rejectUnsafe,
  requestContext,
  respond,
} from '../../../../../src/blog/comments/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ slug: string }> };

/** GET /api/posts/[slug]/comments — 공개 댓글 목록 */
export async function GET(_req: Request, { params }: Ctx) {
  const slug = decodeSlug((await params).slug);
  return respond(await commentsService().list(slug));
}

/** POST /api/posts/[slug]/comments — 익명 댓글 남기기 { nickname?, password, body, parentId?, website(honeypot) } */
export async function POST(req: Request, { params }: Ctx) {
  const slug = decodeSlug((await params).slug);
  const blocked = rejectUnsafe(req);
  if (blocked) return blocked;
  return respond(await commentsService().create(slug, await jsonBody(req), await requestContext(req)));
}
