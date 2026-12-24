/**
 * 로그인 뒤 돌아갈 경로. 쿼리로 받는 값이라 그대로 redirect 하면 오픈 리다이렉트가 된다 —
 * 「/ 로 시작하는 사이트 안 경로」만 통과시키고 나머지는 기본 경로로 바꾼다.
 */
export const DEFAULT_NEXT = '/games';

export function safeNext(value: string | null | undefined, fallback: string = DEFAULT_NEXT): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > 512) return fallback;
  // 제어 문자 · 역슬래시(브라우저가 / 로 읽는다) · 인코딩된 역슬래시
  if (/[\u0000-\u001f\u007f\\]/.test(value) || /%5c/i.test(value)) return fallback;
  if (!value.startsWith('/') || value.startsWith('//')) return fallback;
  let url: URL;
  try {
    url = new URL(value, 'http://internal.invalid');
  } catch {
    return fallback;
  }
  if (url.origin !== 'http://internal.invalid') return fallback;
  // 검사는 **정규화된** 경로에 한다 — 돌려주는 값이 그것이기 때문이다.
  // 원문만 보면 "/.//evil.example" 이 통과한 뒤 점 세그먼트가 지워져 "//evil.example"(다른 출처)이 된다.
  const path = url.pathname;
  if (path.includes('//')) return fallback;
  const lower = path.toLowerCase().replace(/\/+$/, '');
  if (lower === '/login' || lower === '/api' || lower.startsWith('/api/')) return fallback;
  return path + url.search;
}
