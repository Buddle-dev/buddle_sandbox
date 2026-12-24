import type { NextConfig } from 'next';

import { gamesRewrites } from './src/games/rewrites';
import { gameHeaders, securityHeaders } from './src/security/headers';

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // X-Powered-By: Next.js 노출 제거 — 스택 정보를 공짜로 주지 않는다
  poweredByHeader: false,
  // 모든 경로에 보안 헤더(CSP · HSTS · 클릭재킹 · 권한 정책). 정의와 이유는 src/security/headers.ts
  async headers() {
    const dev = process.env.NODE_ENV !== 'production';
    return [
      { source: '/:path*', headers: securityHeaders({ dev }) },
      // 게임 경로 — zone(apps/games/vercel.json)과 같은 값의 사본. Next 서버는 외부 rewrite 응답에 이걸 붙이지 않는다(src/security/headers.ts)
      { source: '/games/:id/:path*', headers: gameHeaders({ dev }) },
    ];
  },
  // /games/<id>/… → games zone(apps/games, 정적). GAMES_ZONE_URL 이 없으면 규칙이 없고 404 다. /games 자체(목록)는 이 앱이 그린다
  async rewrites() {
    return gamesRewrites();
  },
  // 워크스페이스 패키지(@sandbox/ui)는 소스(TS/CSS)로 소비한다 — Next 가 직접 트랜스파일.
  transpilePackages: ['@sandbox/ui', '@sandbox/tokens', '@sandbox/schema', '@sandbox/game-catalog'],
  // 댓글 API 는 글이 실제로 있는지 content/posts 를 읽어 확인한다 — 서버리스 함수 번들에 .md 를 함께 싣는다
  outputFileTracingIncludes: {
    '/api/posts/[slug]/comments': ['./content/posts/**/*.md'],
  },
  experimental: {
    optimizePackageImports: ['lucide-react'],
  },
};

export default nextConfig;
