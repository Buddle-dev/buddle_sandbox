import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  test: {
    // @nx/vitest 는 reporters 가 없으면 요약을 감춘다 — 테스트 밖 미처리 오류로 실패해도 이유가 안 보였다
    reporters: ['default'],
    globals: true,
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
