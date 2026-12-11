import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * apps/web — Vitest(jsdom). Three/WebGL 은 테스트하지 않는다(브라우저 캡처 + qa-verifier).
 * 스크롤 매핑 순수 함수, 훅(IO 모킹), 섹션 렌더만.
 */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@sandbox/ui': fileURLToPath(new URL('../../packages/ui/src', import.meta.url)),
    },
  },
  test: {
    // @nx/vitest 는 reporters 가 없으면 요약을 감춘다 — 테스트 밖 미처리 오류로 실패해도 이유가 안 보였다
    reporters: ['default'],
    environment: 'jsdom',
    globals: true,
    css: false,
    setupFiles: ['tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}', 'app/**/*.test.{ts,tsx}'],
  },
});
