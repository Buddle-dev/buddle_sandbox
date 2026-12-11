/**
 * 숫자 섹션 스파크라인 — 주요 과정(content `teaching.courses`)의 시작일 순 누적 강의 시간.
 * 축 숫자는 그리지 않는다(이력서에 없는 수치를 만들지 않기 위해, apps/web 규칙 5). 추세만.
 * 경로는 단조 큐빅(Fritsch–Carlson) 베지어(viewBox 1000×200) — 점마다 기울기가 이어져 꺾임 없이 매끈하고,
 * 누적값이라 이웃 점 사이를 넘치지 않는다. (v4 첫 판의 1/3 수평 제어점은 점마다 기울기 0 이라 계단처럼 보였다)
 */
export type CourseLike = { date: string; hours: string };
export type CumulativePoint = { key: string; total: number };

/** "64h" · "28.5h" · "6h+" → 숫자. 숫자가 없으면 0. */
export function parseHours(hours: string): number {
  const m = hours.match(/\d+(?:\.\d+)?/);
  return m ? Number(m[0]) : 0;
}

/** 날짜 문자열의 시작일 → "YYYY.MM.DD" 정렬 키. "2024" 처럼 연도만 있으면 그 해 1월 1일. */
export function sortKey(date: string): string {
  const full = date.match(/^(\d{4})\.(\d{2})\.(\d{2})/);
  if (full) return `${full[1]}.${full[2]}.${full[3]}`;
  const year = date.match(/^(\d{4})/);
  return year ? `${year[1]}.01.01` : date;
}

/** 시작일 순으로 정렬 · 같은 시작일 합산 · 누적. */
export function cumulativeByDate(courses: readonly CourseLike[]): CumulativePoint[] {
  const byKey = new Map<string, number>();
  for (const c of courses) {
    const k = sortKey(c.date);
    byKey.set(k, (byKey.get(k) ?? 0) + parseHours(c.hours));
  }
  const keys = [...byKey.keys()].sort();
  let total = 0;
  return keys.map((key) => {
    total += byKey.get(key) ?? 0;
    return { key, total };
  });
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(/\.?0+$/, ''));

/** 값 배열 → 점 좌표. 값이 클수록 위(y 작음). 전부 같은 값이면 바닥선. 1개면 x=0. */
export function sparklinePoints(values: readonly number[], width = 1000, height = 200, pad = 8): Array<readonly [number, number]> {
  if (values.length === 0) return [];
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min;
  const innerH = height - pad * 2;
  const y = (v: number) => (span === 0 ? height - pad : height - pad - ((v - min) / span) * innerH);
  const step = values.length > 1 ? width / (values.length - 1) : 0;
  return values.map((v, i) => [i * step, y(v)] as const);
}

/** 값 배열 → SVG path d. 값 1개면 수평선. */
export function sparklinePath(values: readonly number[], width = 1000, height = 200, pad = 8): string {
  const pts = sparklinePoints(values, width, height, pad);
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M0,${fmt(pts[0][1])} L${fmt(width)},${fmt(pts[0][1])}`;
  const n = pts.length;
  const dx = (i: number) => pts[i + 1][0] - pts[i][0];
  const sec = Array.from({ length: n - 1 }, (_, i) => (pts[i + 1][1] - pts[i][1]) / dx(i));
  // 점별 접선 — 양끝은 이웃 할선, 가운데는 할선 평균. 부호가 바뀌거나 평평하면 0(넘침 방지)
  const m = pts.map((_, i) => {
    if (i === 0) return sec[0];
    if (i === n - 1) return sec[n - 2];
    return sec[i - 1] * sec[i] <= 0 ? 0 : (sec[i - 1] + sec[i]) / 2;
  });
  // Fritsch–Carlson 보정 — α²+β² > 9 이면 접선을 줄여 단조성을 지킨다
  for (let i = 0; i < n - 1; i++) {
    if (sec[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
      continue;
    }
    const a = m[i] / sec[i];
    const b = m[i + 1] / sec[i];
    const h = a * a + b * b;
    if (h > 9) {
      const t = 3 / Math.sqrt(h);
      m[i] = t * a * sec[i];
      m[i + 1] = t * b * sec[i];
    }
  }
  let d = `M${fmt(pts[0][0])},${fmt(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    const h = dx(i) / 3;
    d += ` C${fmt(x0 + h)},${fmt(y0 + m[i] * h)} ${fmt(x1 - h)},${fmt(y1 - m[i + 1] * h)} ${fmt(x1)},${fmt(y1)}`;
  }
  return d;
}

/**
 * 스크럽 — 선 위 각 점(시작일)에 해당하는 과정들. 표시에는 과정의 원래 값(날짜·제목·시간)만 쓴다.
 * 누적 합은 선의 높이로만 쓰고 숫자로 보여주지 않는다(규칙 5).
 */
export type ScrubPoint<T> = { key: string; total: number; courses: T[] };

export function scrubPoints<T extends CourseLike>(courses: readonly T[]): ScrubPoint<T>[] {
  return cumulativeByDate(courses).map((p) => ({ ...p, courses: courses.filter((c) => sortKey(c.date) === p.key) }));
}

/** 가로 비율(0~1) → 가장 가까운 점 index. n 이 0 이면 -1. */
export function nearestIndex(ratio: number, n: number): number {
  if (n <= 0) return -1;
  if (n === 1) return 0;
  const r = Math.min(1, Math.max(0, ratio));
  return Math.round(r * (n - 1));
}

/** 차트 양끝 날짜 — 원래 날짜 문자열의 시작일을 연 · 월까지만 자른다("2026.10.13 ~ 10.22" → "2026.10", "2024" → "2024"). */
export function axisLabel(date: string): string {
  return date.split('~')[0].trim().slice(0, 7);
}

/**
 * 툴팁 가로 이동 — 점의 가로 비율 r 만큼 툴팁을 자기 폭 기준으로 당긴다(left: r×100%, translateX(−r×100%)).
 * 툴팁 왼쪽 = r×(차트 폭 − 툴팁 폭) 이라, 툴팁이 차트보다 좁기만 하면 어느 점에서도 차트 안에 있다.
 * (v4 첫 판의 3단 정렬 start/center/end 는 가운데 점에서 긴 제목이 390 화면 밖으로 잘렸다 — qa 실측)
 */
export function tooltipShift(ratio: number): string {
  const r = Math.min(1, Math.max(0, ratio));
  return `${r === 0 ? 0 : -Number((r * 100).toFixed(3))}%`;
}
