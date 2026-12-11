import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

/**
 * packages/tokens primitives.css 에서 색 값을 읽는다 — CSS 변수를 쓸 수 없는 곳(OG 이미지 · ImageResponse)용.
 * cwd 는 실행 주체마다 다르다(next build · vitest = apps/web, nx = 저장소 루트) → 위로 올라가며 찾는다.
 */
const REL = 'packages/tokens/src/primitives.css';
let cache: string | null = null;

function findPrimitives(from = process.cwd()): string {
  for (let dir = from; ; dir = dirname(dir)) {
    const file = join(dir, REL);
    if (existsSync(file)) return file;
    if (dirname(dir) === dir) throw new Error(`${REL} not found above ${from}`);
  }
}

export function readTokenColor(name: string): string {
  cache ??= readFileSync(findPrimitives(), 'utf8');
  const m = cache.match(new RegExp(`--bs-color-${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:\\s*(#[0-9A-Fa-f]{3,8})\\s*;`));
  if (!m) throw new Error(`token not found: --bs-color-${name}`);
  return m[1];
}
