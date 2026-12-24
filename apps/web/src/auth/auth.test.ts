import { authConfig } from './config';
import { ownerAccess } from './owner';
import { safeNext } from './safe-next';

describe('authConfig', () => {
  const ok = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_abc' };

  it('URL 과 publishable 키가 다 있어야 켜진다', () => {
    expect(authConfig(ok)).toEqual({ url: 'https://x.supabase.co', publishableKey: 'sb_publishable_abc' });
    expect(authConfig({ ...ok, SUPABASE_URL: undefined })).toBeNull();
    expect(authConfig({ ...ok, SUPABASE_PUBLISHABLE_KEY: ' ' })).toBeNull();
    expect(authConfig({ ...ok, SUPABASE_URL: 'x.supabase.co' })).toBeNull();
  });

  it('secret 키를 로그인 쿠키 클라이언트에 쓰지 않는다 — 넣으면 꺼진다', () => {
    expect(authConfig({ ...ok, SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' })).toBeNull();
  });
});

describe('ownerAccess', () => {
  const base = { nodeEnv: 'production', devBypass: undefined, ownerId: 'owner-uuid', sessionUserId: 'owner-uuid' };

  it('로그인한 사용자 id 가 소유자 id 와 같을 때만 연다', () => {
    expect(ownerAccess(base)).toBe(true);
    expect(ownerAccess({ ...base, sessionUserId: 'someone-else' })).toBe(false);
    expect(ownerAccess({ ...base, sessionUserId: null })).toBe(false);
  });

  it('소유자 id 가 설정되지 않으면 절대 열리지 않는다 (빈 값끼리 같다고 통과 금지)', () => {
    expect(ownerAccess({ ...base, ownerId: undefined, sessionUserId: undefined })).toBe(false);
    expect(ownerAccess({ ...base, ownerId: '', sessionUserId: '' })).toBe(false);
    expect(ownerAccess({ ...base, ownerId: '  ', sessionUserId: '  ' })).toBe(false);
  });

  it('개발 우회는 production 이 아닐 때 값이 정확히 1 일 때만', () => {
    const anon = { ...base, sessionUserId: null };
    expect(ownerAccess({ ...anon, devBypass: '1' })).toBe(false);
    expect(ownerAccess({ ...anon, nodeEnv: 'development', devBypass: '1' })).toBe(true);
    expect(ownerAccess({ ...anon, nodeEnv: 'development', devBypass: 'true' })).toBe(false);
  });
});

describe('safeNext', () => {
  it('사이트 안의 경로는 그대로 돌려준다', () => {
    expect(safeNext('/games')).toBe('/games');
    expect(safeNext('/write/abc?x=1')).toBe('/write/abc?x=1');
  });

  it('다른 출처로 보내는 값은 기본 경로로 바꾼다 (오픈 리다이렉트 방지)', () => {
    for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', '/%5Cevil.example', 'games', '', null, undefined, '/a\nb', 'javascript:alert(1)', '/\t/evil.example']) {
      expect(safeNext(bad)).toBe('/games');
    }
  });

  it('점 세그먼트로 // 를 만들어 내는 입력을 막는다 (qa 2026-12-23 HIGH — 정규화 뒤 pathname 이 //evil 이 됐다)', () => {
    const bad = ['/.//evil.example', '/..//evil.example', '/%2e//evil.example', '/.%2e//evil.example', '/x/..//evil.example', '/games/..//evil.example/x', '/.///evil.example', '/a//b'];
    for (const v of bad) expect(safeNext(v)).toBe('/games');
  });

  it('어떤 입력이든 결과는 사이트 안에 머물고, 한 번 더 통과시켜도 같다', () => {
    const inputs = ['/games', '/write/abc?x=1', '/.//evil.example', '/%2e%2e//evil.example', '//evil.example', '/blog/한글-슬러그', '/a/./b/../c', '/?next=//evil.example', '/;//evil.example', '/@evil.example'];
    for (const v of inputs) {
      const out = safeNext(v);
      expect(new URL(out, 'https://buddle.it.kr').origin).toBe('https://buddle.it.kr');
      expect(out.startsWith('//')).toBe(false);
      expect(safeNext(out)).toBe(out);
    }
  });

  it('로그인 화면 · API 로 되돌려 무한 왕복시키지 않는다', () => {
    for (const v of ['/api/auth/login', '/login', '/login/', '/LOGIN', '/login?next=/games', '/API/auth/login']) expect(safeNext(v)).toBe('/games');
  });
});
