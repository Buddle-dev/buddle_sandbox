// @vitest-environment node
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { contentSecurityPolicy, gameContentSecurityPolicy, gameHeaders, securityHeaders } from './headers';

const get = (dev: boolean, key: string) => securityHeaders({ dev }).find((h) => h.key === key)?.value;

describe('securityHeaders', () => {
  it('기본 세트가 빠짐없이 들어간다', () => {
    const keys = securityHeaders({ dev: false }).map((h) => h.key);
    expect(keys).toEqual([
      'Content-Security-Policy',
      'Strict-Transport-Security',
      'X-Content-Type-Options',
      'X-Frame-Options',
      'Referrer-Policy',
      'Permissions-Policy',
      'Cross-Origin-Opener-Policy',
    ]);
  });

  it('HSTS 는 2년 + 서브도메인, preload 는 넣지 않는다(되돌리기 어려운 약속)', () => {
    expect(get(false, 'Strict-Transport-Security')).toBe('max-age=63072000; includeSubDomains');
  });

  it('클릭재킹 차단 — X-Frame-Options DENY + CSP frame-ancestors none', () => {
    expect(get(false, 'X-Frame-Options')).toBe('DENY');
    expect(contentSecurityPolicy({ dev: false })).toContain("frame-ancestors 'none'");
  });

  it('권한 정책 — 카메라·마이크·위치는 끄고, 이메일 복사용 클립보드 쓰기만 자기 출처에 허용', () => {
    const v = get(false, 'Permissions-Policy')!;
    expect(v).toContain('camera=()');
    expect(v).toContain('microphone=()');
    expect(v).toContain('geolocation=()');
    expect(v).toContain('clipboard-write=(self)');
  });
});

describe('contentSecurityPolicy', () => {
  const prod = contentSecurityPolicy({ dev: false });
  const dev = contentSecurityPolicy({ dev: true });

  it('운영은 eval 금지, 개발만 HMR 용 unsafe-eval · ws 허용', () => {
    expect(prod).not.toContain('unsafe-eval');
    expect(prod).not.toContain('ws:');
    expect(dev).toContain("'unsafe-eval'");
    expect(dev).toContain('ws:');
  });

  it('폰트 CDN(Pretendard · JetBrains Mono) 만 외부로 연다', () => {
    expect(prod).toContain('style-src');
    expect(prod).toMatch(/style-src [^;]*https:\/\/cdn\.jsdelivr\.net[^;]*https:\/\/fonts\.googleapis\.com/);
    expect(prod).toMatch(/font-src [^;]*https:\/\/fonts\.gstatic\.com/);
    expect(prod).toMatch(/script-src 'self' 'unsafe-inline'(;|$)/);
  });

  it('플러그인 · base 탈취 · 외부 폼 전송 차단, http 는 https 로 올린다', () => {
    for (const d of ["object-src 'none'", "base-uri 'self'", "form-action 'self'", 'upgrade-insecure-requests']) expect(prod).toContain(d);
    expect(dev).not.toContain('upgrade-insecure-requests');
  });
});

describe('gameHeaders — /games/<id>/… (games zone 으로 rewrite 되는 경로)', () => {
  const get = (key: string) => gameHeaders({ dev: false }).find((h) => h.key === key)?.value ?? '';

  it('게임 주소가 Referer 로 새지 않고, 검색에 잡히지 않는다', () => {
    expect(get('Referrer-Policy')).toBe('no-referrer');
    expect(get('X-Robots-Tag')).toContain('noindex');
  });

  it('CSP 는 three.js 가 쓰는 blob: 만 더 열고 외부 출처는 열지 않는다', () => {
    const csp = get('Content-Security-Policy');
    expect(csp).toMatch(/connect-src 'self' blob:(;|$)/);
    expect(csp).toMatch(/worker-src 'self'(;|$)/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).not.toMatch(/https?:/);
    expect(csp).not.toContain("'unsafe-eval'");
    // 게임은 Vite 모듈 번들이라 인라인 스크립트가 필요 없다 — 메인 사이트보다 좁다
    expect(csp).toMatch(/script-src 'self'(;|$)/);
  });

  it('메인 사이트의 CSP 는 그대로다 (blob: 연결을 열지 않는다)', () => {
    expect(contentSecurityPolicy({ dev: false })).toMatch(/connect-src 'self'(;|$)/);
  });
});

describe('zone(apps/games/vercel.json)과 gameHeaders 는 같은 값을 보낸다', () => {
  // import 가 아니라 파일 읽기다 — web 이 games 프로젝트 코드에 의존하지 않는다(경계 규칙)
  const file = fileURLToPath(new URL('../../../games/vercel.json', import.meta.url));
  const zone: { headers: { source: string; headers: { key: string; value: string }[] }[] } = JSON.parse(readFileSync(file, 'utf8'));
  const zoneGet = (key: string) => zone.headers.find((h) => h.source === '/(.*)')?.headers.find((h) => h.key === key)?.value;

  it('CSP · Referrer-Policy · X-Robots-Tag', () => {
    // zone 은 정적 설정이라 upgrade-insecure-requests 를 뺀 형태(= dev)와 같다
    expect(zoneGet('Content-Security-Policy')).toBe(gameContentSecurityPolicy({ dev: true }));
    for (const key of ['Referrer-Policy', 'X-Robots-Tag']) {
      expect(zoneGet(key)).toBe(gameHeaders({ dev: false }).find((h) => h.key === key)?.value);
    }
  });
});
