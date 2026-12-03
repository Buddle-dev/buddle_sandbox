// @vitest-environment node
import { type CommentsDb, DbError, clientIp, createCommentsService, hashIp, type Row } from './service';

const row = (over: Partial<Row> = {}): Row => ({
  id: '00000000-0000-4000-8000-000000000001',
  post_slug: 'post-a',
  parent_id: null,
  nickname: '버들',
  body: '본문',
  is_deleted: false,
  is_author: false,
  created_at: '2026-12-03T01:00:00+00:00',
  updated_at: '2026-12-03T01:00:00+00:00',
  ...over,
});

function fakeDb(over: Partial<CommentsDb> = {}): CommentsDb {
  return {
    list: vi.fn().mockResolvedValue([row()]),
    create: vi.fn().mockResolvedValue(row()),
    update: vi.fn().mockResolvedValue({ status: 'ok', comment: row({ body: '고침' }) }),
    remove: vi.fn().mockResolvedValue({ status: 'ok', soft: false }),
    ...over,
  };
}

const exists = async (slug: string) => slug === 'post-a';
const ctx = { ip: '203.0.113.7', salt: 'pepper', isAuthor: false };
const valid = { nickname: '버들', password: 'pw1234', body: '좋아요' };

describe('hashIp / clientIp', () => {
  it('hashes ip with a salt (no raw ip leaves the server) and is stable', () => {
    expect(hashIp('1.2.3.4', 's')).toMatch(/^[0-9a-f]{64}$/);
    expect(hashIp('1.2.3.4', 's')).toBe(hashIp('1.2.3.4', 's'));
    expect(hashIp('1.2.3.4', 's')).not.toBe(hashIp('1.2.3.4', 't'));
  });

  it('prefers platform headers the client cannot spoof over x-forwarded-for', () => {
    expect(clientIp(new Headers({ 'x-forwarded-for': '7.7.7.7', 'x-vercel-forwarded-for': '203.0.113.7' }))).toBe('203.0.113.7');
    expect(clientIp(new Headers({ 'x-forwarded-for': '7.7.7.7', 'cf-connecting-ip': '198.51.100.9' }))).toBe('198.51.100.9');
    expect(clientIp(new Headers({ 'x-forwarded-for': '7.7.7.7', 'x-real-ip': '198.51.100.2' }))).toBe('198.51.100.2');
    expect(clientIp(new Headers({ 'x-forwarded-for': '203.0.113.7, 10.0.0.1' }))).toBe('203.0.113.7');
    expect(clientIp(new Headers())).toBe('unknown');
  });
});

describe('comments service', () => {
  it('is disabled (503) when there is no database', async () => {
    const svc = createCommentsService(null, exists);
    expect(await svc.list('post-a')).toEqual({ status: 503, body: { error: 'disabled' } });
    expect((await svc.create('post-a', valid, ctx)).status).toBe(503);
  });

  it('lists comments in the public camelCase shape with a visible count', async () => {
    const db = fakeDb({ list: vi.fn().mockResolvedValue([row(), row({ id: '00000000-0000-4000-8000-000000000002', is_deleted: true, body: null })]) });
    const res = await createCommentsService(db, exists).list('post-a');
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ count: 1, comments: [{ nickname: '버들', isDeleted: false }, { body: null, isDeleted: true }] });
  });

  it('404s for a post that does not exist (no rows created for random slugs)', async () => {
    const db = fakeDb();
    const svc = createCommentsService(db, exists);
    expect((await svc.list('nope')).status).toBe(404);
    expect((await svc.create('nope', valid, ctx)).status).toBe(404);
    expect(db.create).not.toHaveBeenCalled();
  });

  it('validates input with the shared schema (400 + first message)', async () => {
    const res = await createCommentsService(fakeDb(), exists).create('post-a', { ...valid, body: ' ' }, ctx);
    expect(res).toEqual({ status: 400, body: { error: 'invalid', message: '댓글 내용을 입력해 주세요.' } });
  });

  it('hides zod\'s english default message when the body is not an object', async () => {
    expect(await createCommentsService(fakeDb(), exists).create('post-a', undefined, ctx)).toEqual({
      status: 400,
      body: { error: 'invalid', message: '입력한 내용을 확인해 주세요.' },
    });
  });

  it('creates with a hashed ip and returns 201', async () => {
    const db = fakeDb();
    const res = await createCommentsService(db, exists).create('post-a', valid, ctx);
    expect(res.status).toBe(201);
    expect(db.create).toHaveBeenCalledWith(
      expect.objectContaining({ postSlug: 'post-a', ipHash: hashIp(ctx.ip, ctx.salt), isAuthor: false, password: 'pw1234' }),
    );
  });

  it('honeypot filled → pretends success without touching the db', async () => {
    const db = fakeDb();
    const res = await createCommentsService(db, exists).create('post-a', { ...valid, website: 'http://spam' }, ctx);
    expect(res.status).toBe(201);
    expect(db.create).not.toHaveBeenCalled();
  });

  it('maps db errors: rate_limited → 429, invalid_parent → 400, unknown → 500', async () => {
    const svc = (msg: string) => createCommentsService(fakeDb({ create: vi.fn().mockRejectedValue(new DbError(msg)) }), exists);
    expect((await svc('rate_limited').create('post-a', valid, ctx)).status).toBe(429);
    expect((await svc('invalid_parent').create('post-a', valid, ctx)).status).toBe(400);
    expect(await svc('boom').create('post-a', valid, ctx)).toEqual({ status: 500, body: { error: 'server' } });
  });

  it('edit/delete map rpc statuses to http', async () => {
    const id = '00000000-0000-4000-8000-000000000001';
    const mk = (r: unknown) => createCommentsService(fakeDb({ update: vi.fn().mockResolvedValue(r), remove: vi.fn().mockResolvedValue(r) }), exists);
    expect((await mk({ status: 'ok', comment: row({ body: '고침' }) }).edit(id, { password: 'pw1234', body: '고침' }, ctx)).body).toMatchObject({ body: '고침' });
    expect(await mk({ status: 'wrong_password', remaining: 3 }).edit(id, { password: 'xxxx', body: 'a' }, ctx)).toEqual({
      status: 403,
      body: { error: 'wrong_password', remaining: 3 },
    });
    expect(await mk({ status: 'locked', retry_after: 420 }).remove(id, { password: 'xxxx' }, ctx)).toEqual({
      status: 423,
      body: { error: 'locked', retryAfter: 420 },
    });
    expect((await mk({ status: 'not_found' }).remove(id, { password: 'xxxx' }, ctx)).status).toBe(404);
    expect((await mk({ status: 'ok', soft: true }).remove(id, { password: 'pw1234' }, ctx)).status).toBe(200);
  });

  it('rejects a malformed comment id before hitting the db', async () => {
    const db = fakeDb();
    expect((await createCommentsService(db, exists).remove('not-a-uuid', { password: 'x' }, ctx)).status).toBe(404);
    expect(db.remove).not.toHaveBeenCalled();
  });
});
