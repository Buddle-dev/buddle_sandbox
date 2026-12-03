import { CommentCreate, CommentEdit, CommentDelete, Comment, COMMENT_MAX, threadComments } from '../src/index';

describe('CommentCreate', () => {
  const ok = { nickname: '버들', password: 'pw1234', body: '좋은 글이에요', website: '' };

  it('accepts a valid anonymous comment and trims fields', () => {
    expect(CommentCreate.parse({ ...ok, nickname: '  버들 ', body: '  본문 ' })).toEqual({
      nickname: '버들',
      password: 'pw1234',
      body: '본문',
      parentId: null,
      website: '',
    });
  });

  it('treats a blank nickname as anonymous', () => {
    expect(CommentCreate.parse({ ...ok, nickname: '   ' }).nickname).toBeNull();
  });

  it('rejects blank or overlong bodies with user-facing messages', () => {
    expect(CommentCreate.safeParse({ ...ok, body: '   ' }).error?.issues[0].message).toBe('댓글 내용을 입력해 주세요.');
    expect(CommentCreate.safeParse({ ...ok, body: '가'.repeat(COMMENT_MAX + 1) }).success).toBe(false);
    expect(CommentCreate.safeParse({ ...ok, body: '가'.repeat(COMMENT_MAX) }).success).toBe(true);
  });

  it('requires a password of 4+ characters and at most 72 bytes (bcrypt), same as SQL', () => {
    expect(CommentCreate.safeParse({ ...ok, password: '123' }).success).toBe(false);
    expect(CommentCreate.safeParse({ ...ok, password: 'x'.repeat(73) }).success).toBe(false);
    expect(CommentCreate.safeParse({ ...ok, password: '가'.repeat(24) }).success).toBe(true);
    expect(CommentCreate.safeParse({ ...ok, password: '가'.repeat(25) }).success).toBe(false);
    // 이모지 2개는 UTF-16 으로 4단위지만 글자는 2개 — SQL char_length 와 같이 거절
    expect(CommentCreate.safeParse({ ...ok, password: '🔥🔥' }).success).toBe(false);
  });

  it('counts body length in code points like SQL char_length', () => {
    expect(CommentCreate.safeParse({ ...ok, body: '🔥'.repeat(COMMENT_MAX) }).success).toBe(true);
  });

  it('caps nickname at 20 chars and parentId must be a uuid', () => {
    expect(CommentCreate.safeParse({ ...ok, nickname: 'a'.repeat(21) }).success).toBe(false);
    expect(CommentCreate.safeParse({ ...ok, parentId: 'nope' }).success).toBe(false);
  });

  it('honeypot: a filled website field is still parseable (server drops it silently)', () => {
    expect(CommentCreate.parse({ ...ok, website: 'http://spam' }).website).toBe('http://spam');
  });
});

describe('CommentEdit / CommentDelete', () => {
  it('edit needs password + body, delete needs password', () => {
    expect(CommentEdit.safeParse({ password: 'pw1234', body: '고침' }).success).toBe(true);
    expect(CommentEdit.safeParse({ password: 'pw1234', body: '' }).success).toBe(false);
    expect(CommentDelete.safeParse({ password: '' }).success).toBe(false);
  });
});

describe('Comment (response) + threadComments', () => {
  const row = (id: string, parentId: string | null, createdAt: string) =>
    Comment.parse({
      id,
      parentId,
      nickname: null,
      body: id,
      isDeleted: false,
      isAuthor: false,
      createdAt,
      updatedAt: createdAt,
    });

  it('groups replies under their parent, both in chronological order', () => {
    const a = '00000000-0000-4000-8000-00000000000a';
    const b = '00000000-0000-4000-8000-00000000000b';
    const r1 = '00000000-0000-4000-8000-0000000000c1';
    const r2 = '00000000-0000-4000-8000-0000000000c2';
    const threads = threadComments([
      row(r2, a, '2026-12-03T03:00:00Z'),
      row(b, null, '2026-12-03T02:00:00Z'),
      row(a, null, '2026-12-03T01:00:00Z'),
      row(r1, a, '2026-12-03T02:30:00Z'),
    ]);
    expect(threads.map((t) => [t.id, t.replies.map((r) => r.id)])).toEqual([
      [a, [r1, r2]],
      [b, []],
    ]);
  });
});
