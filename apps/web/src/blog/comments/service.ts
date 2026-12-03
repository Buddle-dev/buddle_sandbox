import { createHash } from 'node:crypto';

import {
  type Comment,
  CommentCreate,
  CommentDelete,
  CommentEdit,
  type CommentError,
  CommentId,
  type CommentList,
} from '@sandbox/schema';

/**
 * 댓글 Route Handler 의 몸통 — 입력 검증(zod) → DB(RPC) → HTTP 응답 매핑.
 * 규칙(레이트리밋 · 잠금 · 답글 깊이 · 소프트 삭제)은 전부 SQL(supabase/migrations)에 있고, 여기는 옮기기만 한다.
 * DB 는 CommentsDb 인터페이스로 받는다 — 테스트는 가짜, 실서버는 supabase-db.ts.
 */

/** comments_public 뷰 · RPC 가 돌려주는 행(snake_case) */
export interface Row {
  id: string;
  post_slug: string;
  parent_id: string | null;
  nickname: string | null;
  body: string | null;
  is_deleted: boolean;
  is_author: boolean;
  created_at: string;
  updated_at: string;
}

export type MutateResult =
  | { status: 'ok'; comment?: Row; soft?: boolean }
  | { status: 'wrong_password'; remaining: number }
  | { status: 'locked'; retry_after: number }
  | { status: 'not_found' }
  | { status: 'invalid_body' };

export interface CommentsDb {
  list(postSlug: string): Promise<Row[]>;
  /** 검증 · 레이트리밋 위반은 DbError(message = 코드) */
  create(args: {
    postSlug: string;
    parentId: string | null;
    nickname: string | null;
    password: string;
    body: string;
    ipHash: string;
    isAuthor: boolean;
  }): Promise<Row>;
  update(args: { id: string; password: string; body: string; ipHash: string }): Promise<MutateResult>;
  remove(args: { id: string; password: string; ipHash: string }): Promise<MutateResult>;
}

export class DbError extends Error {}

export interface RequestContext {
  ip: string;
  salt: string;
  /** 로그인한 글쓴이면 「작성자」 배지 — 지금은 OAuth 전이라 항상 false */
  isAuthor: boolean;
}

export type Result<T> = { status: number; body: T | CommentError };

export function hashIp(ip: string, salt: string): string {
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex');
}

/**
 * 레이트리밋 · 잠금의 기준 ip. 플랫폼이 덮어쓰는(클라이언트가 위조 못 하는) 헤더를 먼저 본다.
 * - Vercel: x-vercel-forwarded-for / x-real-ip · Cloudflare: cf-connecting-ip
 * - x-forwarded-for 는 마지막 수단 — 프록시 없이 `next start` 로 직접 받으면 위조할 수 있다.
 *   다른 호스트(AWS 등)로 옮기면 그 플랫폼의 신뢰 헤더를 여기에 추가한다(docs/architecture.md §1).
 */
const TRUSTED_IP_HEADERS = ['x-vercel-forwarded-for', 'cf-connecting-ip', 'x-real-ip'];

export function clientIp(headers: Headers): string {
  for (const h of TRUSTED_IP_HEADERS) {
    const v = headers.get(h)?.split(',')[0]?.trim();
    if (v) return v;
  }
  return headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
}

export function toComment(r: Row): Comment {
  return {
    id: r.id,
    parentId: r.parent_id,
    nickname: r.nickname,
    body: r.is_deleted ? null : r.body,
    isDeleted: r.is_deleted,
    isAuthor: r.is_author,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

const err = (status: number, body: CommentError): Result<never> => ({ status, body });
const DISABLED = err(503, { error: 'disabled' });
const NOT_FOUND = err(404, { error: 'not_found' });
const SERVER = err(500, { error: 'server' });
const isUuid = (s: string) => CommentId.safeParse(s).success;

function invalid(e: { issues: { message: string; path: PropertyKey[] }[] }): Result<never> {
  const issue = e.issues[0];
  // 필드 문구(한국어)만 그대로 낸다. 본문 자체가 객체가 아닐 때의 zod 기본 문구(영문)는 감춘다
  return err(400, { error: 'invalid', message: issue?.path.length ? issue.message : '입력한 내용을 확인해 주세요.' });
}

function fromMutate(r: MutateResult): Result<Comment | { ok: true; soft: boolean }> {
  switch (r.status) {
    case 'ok':
      return r.comment ? { status: 200, body: toComment(r.comment) } : { status: 200, body: { ok: true, soft: !!r.soft } };
    case 'wrong_password':
      return err(403, { error: 'wrong_password', remaining: r.remaining });
    case 'locked':
      return err(423, { error: 'locked', retryAfter: r.retry_after });
    case 'not_found':
      return NOT_FOUND;
    case 'invalid_body':
      return err(400, { error: 'invalid', message: '댓글 내용을 입력해 주세요.' });
  }
}

async function guard<T>(run: () => Promise<Result<T>>): Promise<Result<T>> {
  try {
    return await run();
  } catch (e) {
    if (e instanceof DbError) {
      if (e.message === 'rate_limited') return err(429, { error: 'rate_limited', retryAfter: 60 });
      if (/^invalid_/.test(e.message)) return err(400, { error: 'invalid', message: '입력한 내용을 확인해 주세요.' });
    }
    console.error('[comments]', e);
    return SERVER;
  }
}

export function createCommentsService(db: CommentsDb | null, postExists: (slug: string) => Promise<boolean>) {
  return {
    async list(slug: string): Promise<Result<CommentList>> {
      if (!db) return DISABLED;
      if (!(await postExists(slug))) return NOT_FOUND;
      return guard(async () => {
        const comments = (await db.list(slug)).map(toComment);
        return { status: 200, body: { comments, count: comments.filter((c) => !c.isDeleted).length } };
      });
    },

    async create(slug: string, input: unknown, ctx: RequestContext): Promise<Result<Comment | { ok: true }>> {
      if (!db) return DISABLED;
      if (!(await postExists(slug))) return NOT_FOUND;
      const parsed = CommentCreate.safeParse(input);
      if (!parsed.success) return invalid(parsed.error);
      const v = parsed.data;
      // 봇: 저장하지 않고 성공처럼 — 실패를 알려 주면 우회를 배운다
      if (v.website) return { status: 201, body: { ok: true } };
      return guard(async () => {
        const created = await db.create({
          postSlug: slug,
          parentId: v.parentId,
          nickname: v.nickname,
          password: v.password,
          body: v.body,
          ipHash: hashIp(ctx.ip, ctx.salt),
          isAuthor: ctx.isAuthor,
        });
        return { status: 201, body: toComment(created) };
      });
    },

    async edit(id: string, input: unknown, ctx: RequestContext) {
      if (!db) return DISABLED;
      if (!isUuid(id)) return NOT_FOUND;
      const parsed = CommentEdit.safeParse(input);
      if (!parsed.success) return invalid(parsed.error);
      return guard(async () =>
        fromMutate(await db.update({ id, password: parsed.data.password, body: parsed.data.body, ipHash: hashIp(ctx.ip, ctx.salt) })),
      );
    },

    async remove(id: string, input: unknown, ctx: RequestContext) {
      if (!db) return DISABLED;
      if (!isUuid(id)) return NOT_FOUND;
      const parsed = CommentDelete.safeParse(input);
      if (!parsed.success) return invalid(parsed.error);
      return guard(async () => fromMutate(await db.remove({ id, password: parsed.data.password, ipHash: hashIp(ctx.ip, ctx.salt) })));
    },
  };
}
