// @vitest-environment node
/**
 * 인증 배선 — 순수 함수가 아니라 「조립된 것」을 고정한다(qa 2026-12-23: 오픈 리다이렉트가 조합 지점에서 났다).
 * Supabase · next/headers 는 가짜로 바꾼다. 실제 Google 왕복은 여기서 보지 않는다.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const state = vi.hoisted(() => ({
  cookies: [] as { name: string; value: string }[],
  user: null as { id: string } | null,
  getUserError: null as { message: string } | null,
  exchangeError: null as { message: string; code?: string } | null,
  oauthOptions: null as { queryParams?: Record<string, string> } | null,
  getUser: 0,
  getSession: 0,
  signOut: 0,
}));

vi.mock('next/headers', () => ({
  cookies: async () => ({ getAll: () => state.cookies, set: () => {} }),
  headers: async () => new Headers({ host: 'localhost:3000' }),
}));

vi.mock('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: {
      getUser: async () => {
        state.getUser++;
        return { data: { user: state.user }, error: state.getUserError };
      },
      getSession: async () => {
        state.getSession++;
        return { data: { session: null }, error: null };
      },
      exchangeCodeForSession: async () => ({ error: state.exchangeError }),
      signInWithOAuth: async (a: { options: { redirectTo: string; queryParams?: Record<string, string> } }) => (state.oauthOptions = a.options, {
        data: { url: `https://x.supabase.co/auth/v1/authorize?redirect_to=${encodeURIComponent(a.options.redirectTo)}` },
        error: null,
      }),
      signOut: async () => {
        state.signOut++;
        return { error: null };
      },
    },
  }),
}));

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND');
  },
  redirect: (to: string) => {
    throw new Error(`NEXT_REDIRECT:${to}`);
  },
}));

const SESSION = [{ name: 'sb-x-auth-token', value: 'jwt' }];
const AUTH_ENV = { SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_x' };

beforeEach(() => {
  Object.assign(state, { cookies: [], user: null, getUserError: null, exchangeError: null, oauthOptions: null, getUser: 0, getSession: 0, signOut: 0 });
  vi.unstubAllEnvs();
  for (const [k, v] of Object.entries(AUTH_ENV)) vi.stubEnv(k, v);
  // NODE_ENV 는 건드리지 않는다(test) — production 으로 바꾸면 React 의 개발용 JSX 런타임이 깨진다. 우회 플래그 테스트만 따로 바꾼다
  vi.stubEnv('OWNER_USER_ID', 'owner-uuid');
  vi.stubEnv('OWNER_DEV_BYPASS', '');
  vi.stubEnv('BLOG_EDITOR_ENABLED', 'true');
  vi.stubEnv('BLOG_EDITOR_DEV_BYPASS', '');
});
afterEach(() => vi.unstubAllEnvs());

describe('getSessionUserId', () => {
  it('세션 쿠키가 없으면 인증 서버를 부르지 않고 null', async () => {
    const { getSessionUserId } = await import('./session');
    expect(await getSessionUserId()).toBeNull();
    expect(state.getUser).toBe(0);
  });

  it('쿠키를 믿지 않고 getUser 로 확인한다 (getSession 금지)', async () => {
    state.cookies = SESSION;
    state.user = { id: 'owner-uuid' };
    const { getSessionUserId } = await import('./session');
    expect(await getSessionUserId()).toBe('owner-uuid');
    expect(state.getUser).toBe(1);
    expect(state.getSession).toBe(0);
  });

  it('인증 서버가 오류를 주면 비로그인이다', async () => {
    state.cookies = SESSION;
    state.user = { id: 'owner-uuid' };
    state.getUserError = { message: 'expired' };
    const { getSessionUserId } = await import('./session');
    expect(await getSessionUserId()).toBeNull();
  });

  it('로그인 env 가 없으면 쿠키가 있어도 null', async () => {
    vi.stubEnv('SUPABASE_PUBLISHABLE_KEY', '');
    state.cookies = SESSION;
    state.user = { id: 'owner-uuid' };
    const { getSessionUserId } = await import('./session');
    expect(await getSessionUserId()).toBeNull();
  });
});

describe('isOwner · canWrite · isOwnerSession', () => {
  it('소유자 세션이면 열리고, 다른 사람 · 비로그인이면 닫힌다', async () => {
    const { isOwner } = await import('./session');
    const { canWrite, isOwnerSession } = await import('../blog/editor/can-write');
    expect(await isOwner()).toBe(false);

    state.cookies = SESSION;
    state.user = { id: 'someone-else' };
    expect(await isOwner()).toBe(false);
    expect(await canWrite()).toBe(false);
    expect(await isOwnerSession()).toBe(false);

    state.user = { id: 'owner-uuid' };
    expect(await isOwner()).toBe(true);
    expect(await canWrite()).toBe(true);
    expect(await isOwnerSession()).toBe(true);
  });

  it('OWNER_USER_ID 가 없으면 누구에게도 열리지 않는다 (옛 이름 BLOG_OWNER_USER_ID 는 읽지 않는다)', async () => {
    vi.stubEnv('OWNER_USER_ID', '');
    vi.stubEnv('BLOG_OWNER_USER_ID', 'owner-uuid');
    state.cookies = SESSION;
    state.user = { id: 'owner-uuid' };
    const { isOwner } = await import('./session');
    const { canWrite, isOwnerSession } = await import('../blog/editor/can-write');
    expect(await isOwner()).toBe(false);
    expect(await canWrite()).toBe(false);
    expect(await isOwnerSession()).toBe(false);
  });

  it('production 에서는 개발 우회 플래그를 무시한다', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    vi.stubEnv('OWNER_DEV_BYPASS', '1');
    const { isOwner } = await import('./session');
    expect(await isOwner()).toBe(false);
  });
});

describe('/games 목록 페이지', () => {
  it('소유자가 아니면 notFound', async () => {
    const { default: GamesPage } = await import('../../app/games/page');
    await expect(GamesPage()).rejects.toThrow('NEXT_NOT_FOUND');
    state.cookies = SESSION;
    state.user = { id: 'someone-else' };
    await expect(GamesPage()).rejects.toThrow('NEXT_NOT_FOUND');
  });

  it('소유자면 그린다', async () => {
    state.cookies = SESSION;
    state.user = { id: 'owner-uuid' };
    const { default: GamesPage } = await import('../../app/games/page');
    await expect(GamesPage()).resolves.toBeTruthy();
  });
});

describe('/login 페이지', () => {
  it('이미 소유자면 next 로 보내되, 사이트 밖으로는 보내지 않는다', async () => {
    state.cookies = SESSION;
    state.user = { id: 'owner-uuid' };
    const { default: LoginPage } = await import('../../app/login/page');
    await expect(LoginPage({ searchParams: Promise.resolve({ next: '/write' }) })).rejects.toThrow('NEXT_REDIRECT:/write');
    for (const next of ['/.//evil.example', '//evil.example', 'https://evil.example', '/%2e//evil.example']) {
      await expect(LoginPage({ searchParams: Promise.resolve({ next }) })).rejects.toThrow('NEXT_REDIRECT:/games');
    }
  });

  it('로그인 env 가 없으면 notFound', async () => {
    vi.stubEnv('SUPABASE_URL', '');
    const { default: LoginPage } = await import('../../app/login/page');
    await expect(LoginPage({ searchParams: Promise.resolve({}) })).rejects.toThrow('NEXT_NOT_FOUND');
  });
});

describe('/api/auth 라우트', () => {
  const ORIGIN = 'https://buddle.it.kr';
  const EVIL = ['/.//evil.example', '//evil.example', 'https://evil.example', '/%2e//evil.example', '/\\evil.example', '/games/..//evil.example/x'];

  it('callback: 성공하면 next 로, 어떤 next 를 줘도 같은 출처다', async () => {
    const { GET } = await import('../../app/api/auth/callback/route');
    const ok = await GET(new Request(`${ORIGIN}/api/auth/callback?code=abc&next=${encodeURIComponent('/games')}`));
    expect(ok.status).toBe(303);
    expect(ok.headers.get('location')).toBe(`${ORIGIN}/games`);
    for (const next of EVIL) {
      const res = await GET(new Request(`${ORIGIN}/api/auth/callback?code=abc&next=${encodeURIComponent(next)}`));
      expect(res.headers.get('location')).toBe(`${ORIGIN}/games`);
    }
  });

  it('callback: code 가 없거나 교환에 실패하면 로그인 화면으로', async () => {
    const { GET } = await import('../../app/api/auth/callback/route');
    expect((await GET(new Request(`${ORIGIN}/api/auth/callback`))).headers.get('location')).toBe(`${ORIGIN}/login?error=callback`);
    state.exchangeError = { message: 'bad code' };
    expect((await GET(new Request(`${ORIGIN}/api/auth/callback?code=x`))).headers.get('location')).toBe(`${ORIGIN}/login?error=callback`);
  });

  it('login: Supabase 로 보내고, 돌아올 주소의 next 는 사이트 안 경로다', async () => {
    const { GET } = await import('../../app/api/auth/login/route');
    for (const next of ['/write', ...EVIL]) {
      const res = await GET(new Request(`${ORIGIN}/api/auth/login?next=${encodeURIComponent(next)}`));
      expect(res.status).toBe(303);
      const to = new URL(res.headers.get('location') as string);
      expect(to.origin).toBe('https://x.supabase.co');
      const back = new URL(to.searchParams.get('redirect_to') as string);
      expect(back.origin + back.pathname).toBe(`${ORIGIN}/api/auth/callback`);
      expect(back.searchParams.get('next')).toBe(next === '/write' ? '/write' : '/games');
    }
  });

  it('로그인 env 가 없으면 세 라우트 모두 404', async () => {
    vi.stubEnv('SUPABASE_URL', '');
    const login = await import('../../app/api/auth/login/route');
    const callback = await import('../../app/api/auth/callback/route');
    const logout = await import('../../app/api/auth/logout/route');
    expect((await login.GET(new Request(`${ORIGIN}/api/auth/login`))).status).toBe(404);
    expect((await callback.GET(new Request(`${ORIGIN}/api/auth/callback?code=x`))).status).toBe(404);
    expect((await logout.POST(new Request(`${ORIGIN}/api/auth/logout`, { method: 'POST' }))).status).toBe(404);
  });

  it('logout: 다른 사이트가 보낸 요청은 403, 아니면 홈으로', async () => {
    const { POST } = await import('../../app/api/auth/logout/route');
    const cross = await POST(new Request(`${ORIGIN}/api/auth/logout`, { method: 'POST', headers: { 'sec-fetch-site': 'cross-site' } }));
    expect(cross.status).toBe(403);
    expect(state.signOut).toBe(0);
    const same = await POST(new Request(`${ORIGIN}/api/auth/logout`, { method: 'POST', headers: { 'sec-fetch-site': 'same-origin' } }));
    expect(same.headers.get('location')).toBe(`${ORIGIN}/`);
    expect(state.signOut).toBe(1);
  });
});

describe('첫 왕복을 진단할 수 있게', () => {
  it('callback 실패는 이유(코드)만 로그에 남긴다 — code · 토큰 · 설명문은 남기지 않고, 식별자 모양이 아니면 unknown', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const { GET } = await import('../../app/api/auth/callback/route');
      const logFor = async (query: string) => {
        spy.mockClear();
        const res = await GET(new Request(`https://buddle.it.kr/api/auth/callback${query}`));
        expect(res.headers.get('location')).toBe('https://buddle.it.kr/login?error=callback');
        return spy.mock.calls.flat().join(' ');
      };

      state.exchangeError = { message: 'bad verifier detail', code: 'bad_code_verifier' };
      const exchanged = await logFor('?code=SECRETCODE&next=/games');
      expect(exchanged).toContain('bad_code_verifier');
      expect(exchanged).not.toContain('SECRETCODE');
      expect(exchanged).not.toContain('bad verifier detail');
      state.exchangeError = null;

      const provider = await logFor('?error=access_denied&error_code=provider_disabled&error_description=PRIVATE_DETAIL');
      expect(provider).toContain('provider_disabled');
      expect(provider).not.toContain('PRIVATE_DETAIL');

      expect(await logFor('?error=access_denied')).toContain('access_denied');
      expect(await logFor('')).toContain('no_code');

      // 쿼리는 남이 만들 수 있다 — 개행 · 공백 · 긴 값으로 로그 줄을 위조하지 못한다
      for (const bad of ['a%0AINJECTED', 'two%20words', 'x'.repeat(65)]) {
        const logged = await logFor(`?error_code=${bad}`);
        expect(logged).toContain('unknown');
        expect(logged).not.toContain('INJECTED');
        expect(logged).not.toContain('two words');
        expect(logged).not.toContain('x'.repeat(65));
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('Google 계정 선택 화면을 매번 띄운다 — 부계정으로 들어갔을 때 다시 고를 수 있게', async () => {
    const { GET } = await import('../../app/api/auth/login/route');
    await GET(new Request('https://buddle.it.kr/api/auth/login'));
    expect(state.oauthOptions?.queryParams).toEqual({ prompt: 'select_account' });
  });
});
