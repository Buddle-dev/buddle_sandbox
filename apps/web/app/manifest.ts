import type { MetadataRoute } from 'next';

import { SITE } from '../src/seo/site';

/** 웹 앱 매니페스트 — 홈 화면 추가 시 이름 · 아이콘. 아이콘 파일은 app/icon.svg · apple-icon.png */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: SITE.title,
    short_name: SITE.name,
    description: SITE.description,
    lang: 'ko',
    start_url: '/',
    display: 'browser',
    icons: [
      { src: '/icon.svg', sizes: 'any', type: 'image/svg+xml' },
      { src: '/apple-icon.png', sizes: '180x180', type: 'image/png' },
    ],
  };
}
