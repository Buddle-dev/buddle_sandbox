/**
 * 멘토링 캐러셀 — 세로 스크롤을 가로 슬라이드로 바꾼다(2026-12-23, 겹쳐 쌓던 stack 대체).
 * 섹션을 n 장만큼 길게 두고 스테이지를 sticky 로 고정, 스크롤 진행도를 n 등분해 장 하나씩 넘긴다.
 * 이동은 진행도에 붙여 끌지 않고, 장이 바뀔 때 트랙이 한 번 미끄러진다(CSS transition) — 순수 함수만 여기에.
 */
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

/**
 * 섹션(top: 문서 기준 px, height px) 안에서 스테이지가 sticky 로 머무는 구간의 진행도.
 * 스크롤 구간 = height − vh. 구간이 0 이하(섹션이 뷰포트보다 낮음)면 첫 장(0).
 */
export function carouselProgress(sectionTop: number, sectionHeight: number, vh: number, scrollY: number): number {
  const range = sectionHeight - vh;
  if (range <= 0) return 0;
  return clamp01((scrollY - sectionTop) / range);
}

/** 진행도 p 를 n 등분했을 때 지금 보일 장(0 ~ n−1). */
export function carouselIndex(p: number, n: number): number {
  if (n <= 0) return 0;
  return Math.min(n - 1, Math.floor(clamp01(p) * n));
}

/** i 번째 장으로 가는 스크롤 위치 — 그 장 구간의 가운데. 구간이 없으면 섹션 top. */
export function carouselJumpY(i: number, n: number, sectionTop: number, sectionHeight: number, vh: number): number {
  const range = sectionHeight - vh;
  if (range <= 0 || n <= 0) return sectionTop;
  return sectionTop + (range * (i + 0.5)) / n;
}

/** 트랙 이동 — 장 폭(트랙 폭 대비 %) + 간격(CSS 길이) × i 만큼 왼쪽. */
export function carouselTrackX(i: number, slidePct: number, gap: string): string {
  if (i === 0) return 'translate3d(0, 0, 0)';
  return `translate3d(calc(${-i} * (${slidePct}% + ${gap})), 0, 0)`;
}
