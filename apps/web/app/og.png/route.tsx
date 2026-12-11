import { ImageResponse } from 'next/og';

import { SITE } from '../../src/seo/site';
import { readTokenColor } from '../../src/seo/token-colors';

/**
 * 기본 OG 이미지 1200×630 — 링크 미리보기(카톡 · 슬랙 · X)와 검색 결과 썸네일. 빌드 때 한 번 그린다.
 * ImageResponse 기본 글꼴은 라틴 문자 · 보통 굵기만 있어 한글 · 굵게는 쓰지 않는다(글꼴 파일을 저장소에 두지 않는다).
 * 색은 packages/tokens 에서 읽는다(다크 「흑유」 팔레트).
 */
export const dynamic = 'force-static';

export function GET() {
  const c = {
    bg: readTokenColor('obsidian-ink'),
    panel: readTokenColor('obsidian-glaze'),
    fg: readTokenColor('gray-50'),
    muted: readTokenColor('gray-400'),
    accent: readTokenColor('blue-400'),
  };
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          padding: 80,
          background: `radial-gradient(circle at 85% 20%, ${c.panel} 0%, ${c.bg} 60%)`,
          color: c.fg,
        }}
      >
        <div style={{ display: 'flex', width: 72, height: 8, borderRadius: 4, background: c.accent }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ fontSize: 132, letterSpacing: -4, lineHeight: 1 }}>{SITE.name}</div>
          <div style={{ fontSize: 44, color: c.muted }}>{SITE.role}</div>
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: c.accent }}>{SITE.url.replace('https://', '')}</div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
