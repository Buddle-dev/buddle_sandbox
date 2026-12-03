import type { Comment, CommentCreateInput, CommentError, CommentList } from '@sandbox/schema';

/** 브라우저 → 같은 출처 Route Handler. Supabase 를 직접 부르지 않는다 */

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: CommentError };

async function call<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const res = await fetch(url, { ...init, headers: { 'content-type': 'application/json', ...init?.headers } });
    const body = await res.json().catch(() => null);
    if (res.ok) return { ok: true, data: body as T };
    return { ok: false, error: (body as CommentError | null)?.error ? (body as CommentError) : { error: 'server' } };
  } catch {
    return { ok: false, error: { error: 'server' } };
  }
}

const enc = encodeURIComponent;

export const commentsApi = {
  list: (slug: string) => call<CommentList>(`/api/posts/${enc(slug)}/comments`),
  create: (slug: string, input: CommentCreateInput) =>
    call<Comment>(`/api/posts/${enc(slug)}/comments`, { method: 'POST', body: JSON.stringify(input) }),
  edit: (id: string, password: string, body: string) =>
    call<Comment>(`/api/comments/${enc(id)}`, { method: 'PATCH', body: JSON.stringify({ password, body }) }),
  remove: (id: string, password: string) =>
    call<{ ok: true; soft: boolean }>(`/api/comments/${enc(id)}`, { method: 'DELETE', body: JSON.stringify({ password }) }),
};

/** 오류 코드 → 화면 문구(STATES.md 말투) */
export function errorMessage(e: CommentError): string {
  switch (e.error) {
    case 'rate_limited':
      return '잠시 후 다시 남겨 주세요. 1분에 3개까지 쓸 수 있어요.';
    case 'wrong_password':
      return `비밀번호가 맞지 않아요. 남은 시도 ${e.remaining ?? 0}/5`;
    case 'locked':
      return `비밀번호를 여러 번 틀려 잠시 잠겼어요. ${Math.max(1, Math.ceil((e.retryAfter ?? 600) / 60))}분 뒤에 다시 해 주세요.`;
    case 'not_found':
      return '이미 지워진 댓글이에요.';
    case 'invalid':
      return e.message ?? '입력한 내용을 확인해 주세요.';
    case 'disabled':
      return '댓글은 곧 열려요.';
    default:
      return '잠시 문제가 생겼어요. 다시 시도해 주세요.';
  }
}
