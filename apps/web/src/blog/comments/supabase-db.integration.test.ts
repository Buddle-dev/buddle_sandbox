// @vitest-environment node
/**
 * 로컬 Supabase(npx supabase start)에 실제로 붙는 통합 테스트.
 * SUPABASE_TEST_URL · SUPABASE_TEST_SECRET_KEY 가 있을 때만 돈다(CI · 평소 nx test 에서는 건너뜀).
 *   SUPABASE_TEST_URL=http://127.0.0.1:54321 SUPABASE_TEST_SECRET_KEY=<npx supabase status 의 SECRET_KEY> npx vitest run src/blog/comments
 */
import { createClient } from '@supabase/supabase-js';

vi.mock('server-only', () => ({}));

const url = process.env.SUPABASE_TEST_URL;
const key = process.env.SUPABASE_TEST_SECRET_KEY;

describe.skipIf(!url || !key)('supabase comments (integration)', async () => {
  if (!url || !key) return;
  const { supabaseCommentsDb } = await import('./supabase-db');
  const { createCommentsService } = await import('./service');
  const db = supabaseCommentsDb(createClient(url, key, { auth: { persistSession: false } }));
  const run = Date.now();
  const slug = `it-${run}`;
  // 실행마다 다른 ip — 이전 실행의 실패 기록 · 레이트리밋이 다음 실행에 남지 않게
  const ip = (n: number) => `10.${run % 250}.${(run >> 8) % 250}.${n}`;
  const svc = createCommentsService(db, async (s) => s === slug);
  const ctx = (ip: string) => ({ ip, salt: 'integration-salt-0001', isAuthor: false });

  it('create → list → edit → wrong password → delete', async () => {
    const created = await svc.create(slug, { nickname: '통합', password: 'pw1234', body: '첫 댓글' }, ctx(ip(1)));
    expect(created.status).toBe(201);
    const id = (created.body as { id: string }).id;

    const listed = await svc.list(slug);
    expect(listed.body).toMatchObject({ count: 1, comments: [{ id, nickname: '통합', body: '첫 댓글' }] });
    expect(JSON.stringify(listed.body)).not.toMatch(/password|ip_hash/);

    expect((await svc.edit(id, { password: 'pw1234', body: '고친 댓글' }, ctx(ip(1)))).body).toMatchObject({ body: '고친 댓글' });
    expect(await svc.edit(id, { password: 'nope', body: 'x' }, ctx(ip(2)))).toEqual({
      status: 403,
      body: { error: 'wrong_password', remaining: 4 },
    });
    expect((await svc.remove(id, { password: 'pw1234' }, ctx(ip(1)))).status).toBe(200);
    expect((await svc.list(slug)).body).toMatchObject({ count: 0, comments: [] });
  });

  it('rate limit holds under a concurrent burst: exactly 3 of 8 go through', async () => {
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) => svc.create(slug, { password: 'pw1234', body: `burst ${i}` }, ctx(ip(3)))),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(3);
    expect(results.filter((r) => r.status === 429)).toHaveLength(5);
  });

  it('lockout holds under a concurrent burst: at most 5 password checks, then locked', async () => {
    const made = await svc.create(slug, { password: 'pw1234', body: '잠금 대상' }, ctx(ip(4)));
    const id = (made.body as { id: string }).id;
    const results = await Promise.all(
      Array.from({ length: 10 }, () => svc.edit(id, { password: 'wrong', body: 'x' }, ctx(ip(5)))),
    );
    expect(results.filter((r) => r.status === 403)).toHaveLength(5);
    expect(results.filter((r) => r.status === 423)).toHaveLength(5);
    expect((await svc.edit(id, { password: 'pw1234', body: 'x' }, ctx(ip(5)))).status).toBe(423);
  });

  it('the public key cannot touch comments at all', async () => {
    const anonKey = process.env.SUPABASE_TEST_PUBLISHABLE_KEY;
    if (!anonKey) return;
    const anon = createClient(url, anonKey, { auth: { persistSession: false } });
    expect((await anon.from('comments_public').select('*').limit(1)).error).not.toBeNull();
    expect((await anon.rpc('create_comment', { p_post_slug: slug, p_parent_id: null, p_nickname: null, p_password: 'pw1234', p_body: 'x', p_ip_hash: 'h' })).error).not.toBeNull();
  });
});
