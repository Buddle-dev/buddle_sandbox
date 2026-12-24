import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

import vercel from './vercel.json' with { type: 'json' }

// 미리보기도 운영(vercel.json)과 같은 보안 헤더를 보낸다 — CSP 위반을 배포 전에 로컬에서 본다. HSTS · 캐시는 로컬에서 뺀다
const zoneHeaders = Object.fromEntries(
  (vercel.headers.find((h) => h.source === '/(.*)')?.headers ?? [])
    .filter((h) => !['Strict-Transport-Security', 'Cache-Control'].includes(h.key))
    .map((h) => [h.key, h.value]),
)

/**
 * 두 가지 용도: ① Vitest 설정 ② 빌드 결과(dist/)를 로컬에서 그대로 서빙하는 `vite preview`.
 * Next 의 외부 rewrite 는 next.config 의 headers() 를 응답에 붙이지 않는다(로컬 실측) — 게임 응답의 헤더는 zone 이 직접 보내야 한다.
 * appType 'mpa' — SPA 폴백을 끈다. 틀린 id 가 index.html 로 떨어지지 않고 404 가 나와야 한다(운영의 정적 호스트와 같은 동작).
 */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  appType: 'mpa',
  build: { outDir: 'dist' },
  preview: { port: 5190, strictPort: true, headers: zoneHeaders },
  test: {
    reporters: ['default'],
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
})
