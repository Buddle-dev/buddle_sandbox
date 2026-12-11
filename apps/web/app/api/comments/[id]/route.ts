import { commentsService, jsonBody, rejectUnsafe, requestContext, respond } from '../../../../src/blog/comments/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ id: string }> };

/** PATCH /api/comments/[id] — { password, body } */
export async function PATCH(req: Request, { params }: Ctx) {
  const { id } = await params;
  const blocked = rejectUnsafe(req);
  if (blocked) return blocked;
  return respond(await commentsService().edit(id, await jsonBody(req), await requestContext(req)));
}

/** DELETE /api/comments/[id] — { password } */
export async function DELETE(req: Request, { params }: Ctx) {
  const { id } = await params;
  const blocked = rejectUnsafe(req);
  if (blocked) return blocked;
  return respond(await commentsService().remove(id, await jsonBody(req), await requestContext(req)));
}
