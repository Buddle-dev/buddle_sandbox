import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

/**
 * packages/ui — Vitest(jsdom) 설정.
 * Tailwind 는 테스트에서 처리하지 않는다(클래스 문자열만 검증). 시각 검증은 Storybook.
 */
export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [react()],
  resolve: {
    alias: {
      '@sandbox/ui': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // @nx/vitest 는 reporters 가 없으면 요약을 감춘다 — 테스트 밖 미처리 오류로 실패해도 이유가 안 보였다
    reporters: ['default'],
    environment: 'jsdom',
    globals: true,
    css: false,
    setupFiles: ['tests/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
