import { z } from 'zod';

/** 댓글 본문 최대 글자 수 — DB check(comments_body_check)와 같은 값 */
export const COMMENT_MAX = 1000;

/** SQL char_length 와 같은 기준 — UTF-16 단위가 아니라 코드 포인트(이모지 1자 = 1) */
export const charLength = (s: string) => [...s].length;
/** SQL btrim(…, ' \t\r\n') 와 같은 공백만 */
const trimWs = (s: string) => s.replace(/^[ \t\r\n]+|[ \t\r\n]+$/g, '');
const byteLength = (s: string) => new TextEncoder().encode(s).length;

const body = z
  .string()
  .transform(trimWs)
  .pipe(
    z
      .string()
      .refine((s) => charLength(s) >= 1, '댓글 내용을 입력해 주세요.')
      .refine((s) => charLength(s) <= COMMENT_MAX, `댓글은 ${COMMENT_MAX.toLocaleString('en-US')}자까지 쓸 수 있어요.`),
  );

/** bcrypt 는 앞 72바이트만 본다 — 길이 상한은 바이트(한글 24자 · 영문 72자) */
const password = z
  .string()
  .refine((s) => charLength(s) >= 4, '비밀번호는 4자 이상이에요.')
  .refine((s) => byteLength(s) <= 72, '비밀번호가 너무 길어요. 영문 72자 · 한글 24자까지예요.');

/** 댓글 id(경로 파라미터) */
export const CommentId = z.uuid();

/** POST /api/posts/[slug]/comments */
export const CommentCreate = z.object({
  nickname: z
    .string()
    .nullish()
    .transform((s) => (s ? trimWs(s) : '') || null)
    .pipe(z.string().refine((s) => charLength(s) <= 20, '닉네임은 20자까지예요.').nullable()),
  password,
  body,
  parentId: z.uuid().nullish().transform((v) => v ?? null),
  /** honeypot — 사람에게는 보이지 않는 칸. 채워져 오면 서버가 저장하지 않고 성공처럼 답한다 */
  website: z.string().max(200).optional().default(''),
});
export type CommentCreate = z.infer<typeof CommentCreate>;
export type CommentCreateInput = z.input<typeof CommentCreate>;

/** PATCH /api/comments/[id] */
export const CommentEdit = z.object({ password, body });
export type CommentEdit = z.infer<typeof CommentEdit>;

/** DELETE /api/comments/[id] */
export const CommentDelete = z.object({ password: z.string().min(1, '비밀번호를 입력해 주세요.') });
export type CommentDelete = z.infer<typeof CommentDelete>;

/** 응답의 댓글 한 개(공개 형태 — 비밀번호 · ip 없음) */
export const Comment = z.object({
  id: z.uuid(),
  parentId: z.uuid().nullable(),
  nickname: z.string().nullable(),
  body: z.string().nullable(),
  isDeleted: z.boolean(),
  isAuthor: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type Comment = z.infer<typeof Comment>;

export const CommentList = z.object({ comments: z.array(Comment), count: z.number().int().nonnegative() });
export type CommentList = z.infer<typeof CommentList>;

/** 오류 응답 — UI 문구는 클라이언트가 code 로 고른다 */
export const COMMENT_ERRORS = [
  'disabled',
  'invalid',
  'rate_limited',
  'wrong_password',
  'locked',
  'not_found',
  'server',
] as const;
export const CommentError = z.object({
  error: z.enum(COMMENT_ERRORS),
  message: z.string().optional(),
  remaining: z.number().int().optional(),
  retryAfter: z.number().int().optional(),
});
export type CommentError = z.infer<typeof CommentError>;

export type CommentThread = Comment & { replies: Comment[] };

/** 평평한 목록 → 최상위 댓글 + 답글(한 단계). 둘 다 작성 순 */
export function threadComments(list: Comment[]): CommentThread[] {
  const byTime = [...list].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
  const roots = new Map<string, CommentThread>();
  for (const c of byTime) if (!c.parentId) roots.set(c.id, { ...c, replies: [] });
  for (const c of byTime) if (c.parentId) roots.get(c.parentId)?.replies.push(c);
  return [...roots.values()];
}
