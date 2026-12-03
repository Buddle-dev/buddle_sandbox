// @vitest-environment node
import { GET as health } from '../../../app/api/health/route';
import { DELETE, PATCH } from '../../../app/api/comments/[id]/route';
import { GET, POST } from '../../../app/api/posts/[slug]/comments/route';

vi.mock('server-only', () => ({}));

// env 가 없을 때(지금 프로덕션) 모든 댓글 API 는 503 disabled, health 는 200 disabled
describe('comment routes without Supabase env', () => {
  const p = <T>(v: T) => ({ params: Promise.resolve(v) });
  const json = (body: unknown, headers: Record<string, string> = {}) =>
    new Request('http://x', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json', ...headers } });

  beforeEach(() => {
    vi.stubEnv('SUPABASE_URL', '');
    vi.stubEnv('SUPABASE_SECRET_KEY', '');
    vi.stubEnv('CRON_SECRET', '');
  });
  afterEach(() => vi.unstubAllEnvs());

  it('answers 503 { error: disabled } with no-store', async () => {
    const res = await GET(new Request('http://x'), p({ slug: 'any' }));
    expect(res.status).toBe(503);
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(await res.json()).toEqual({ error: 'disabled' });
    expect((await POST(json({ password: 'pw1234', body: 'x' }), p({ slug: 'any' }))).status).toBe(503);
    expect((await PATCH(json({}), p({ id: 'x' }))).status).toBe(503);
    expect((await DELETE(json({}), p({ id: 'x' }))).status).toBe(503);
  });

  it('rejects cross-site and non-JSON writes before anything else, and never throws on a malformed slug', async () => {
    expect((await POST(json({}, { 'sec-fetch-site': 'cross-site' }), p({ slug: 'any' }))).status).toBe(403);
    const plain = new Request('http://x', { method: 'POST', body: '{}', headers: { 'content-type': 'text/plain' } });
    expect((await POST(plain, p({ slug: 'any' }))).status).toBe(415);
    expect((await DELETE(new Request('http://x', { method: 'DELETE', body: '{}' }), p({ id: 'x' }))).status).toBe(415);
    // 잘못된 퍼센트 인코딩도 던지지 않는다(받은 그대로 → 지금은 꺼져 있어 503)
    expect((await GET(new Request('http://x'), p({ slug: '%E0%A4%A' }))).status).toBe(503);
  });

  it('health is ok/disabled, and requires the cron bearer when CRON_SECRET is set', async () => {
    expect(await (await health(new Request('http://x'))).json()).toEqual({ ok: true, db: 'disabled' });
    vi.stubEnv('CRON_SECRET', 'c'.repeat(20));
    expect((await health(new Request('http://x'))).status).toBe(401);
    expect((await health(new Request('http://x', { headers: { authorization: `Bearer ${'c'.repeat(20)}` } }))).status).toBe(200);
  });
});
