import { describe, expect, it } from 'vitest';

import { axisLabel, cumulativeByDate, parseHours, sortKey, sparklinePath, tooltipShift } from './sparkline';

describe('parseHours — content 의 hours 문자열("64h" · "28.5h" · "6h+") → 숫자', () => {
  it('정수 · 소수 · 접미 + 를 모두 숫자로', () => {
    expect(parseHours('64h')).toBe(64);
    expect(parseHours('28.5h')).toBe(28.5);
    expect(parseHours('6h+')).toBe(6);
  });
  it('숫자가 없으면 0', () => {
    expect(parseHours('미정')).toBe(0);
  });
});

describe('sortKey — 날짜 문자열 앞부분으로 정렬 키', () => {
  it('"YYYY.MM.DD ~ …" 는 시작일, "YYYY" 만 있으면 그 해 1월 1일', () => {
    expect(sortKey('2026.09.28 ~ 10.08')).toBe('2026.09.28');
    expect(sortKey('2024')).toBe('2024.01.01');
  });
});

describe('cumulativeByDate — 시작일 순 누적 시간', () => {
  const courses = [
    { date: '2026.09.28 ~ 10.08', hours: '64h' },
    { date: '2024', hours: '40h' },
    { date: '2026.09.28 ~ 10.15', hours: '6h+' },
    { date: '2026.01.13 ~ 03.16', hours: '20h' },
  ];
  it('날짜순으로 정렬되고 단조증가하며, 마지막 값은 전체 합', () => {
    const out = cumulativeByDate(courses);
    expect(out.map((p) => p.key)).toEqual(['2024.01.01', '2026.01.13', '2026.09.28']);
    for (let i = 1; i < out.length; i++) expect(out[i].total).toBeGreaterThanOrEqual(out[i - 1].total);
    expect(out.at(-1)?.total).toBe(130);
  });
  it('같은 시작일은 한 점으로 합산된다', () => {
    const out = cumulativeByDate(courses);
    expect(out.find((p) => p.key === '2026.09.28')?.total).toBe(130);
    expect(out).toHaveLength(3);
  });
});

describe('sparklinePath — viewBox 1000×200 단조 큐빅(Fritsch–Carlson) 곡선', () => {
  const ctrl = (d: string) =>
    [...d.matchAll(/C([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+) ([\d.-]+),([\d.-]+)/g)].map((m) => m.slice(1).map(Number));
  it('가운데 점에서 꺾이지 않는다 — 들어오는 접선과 나가는 접선이 한 직선(기울기 연속)', () => {
    const segs = ctrl(sparklinePath([0, 10, 40, 60], 1000, 200, 8));
    for (let i = 0; i < segs.length - 1; i++) {
      const [, , c2x, c2y, px, py] = segs[i];
      const [n1x, n1y] = segs[i + 1];
      const inSlope = (py - c2y) / (px - c2x);
      const outSlope = (n1y - py) / (n1x - px);
      expect(inSlope).toBeCloseTo(outSlope, 3); // 경로 문자열이 소수 둘째 자리로 반올림된다
      // 1/3 수평 제어점(v4 첫 판)은 점마다 기울기 0 이라 계단처럼 보였다
      expect(Math.abs(inSlope)).toBeGreaterThan(0);
    }
  });
  it('값이 내려가는 지점(꺾이는 점)에서도 넘치지 않는다 — 기울기 부호가 바뀌면 접선 0', () => {
    const pts = [0, 50, 10, 60, 0];
    const segs = ctrl(sparklinePath(pts, 1000, 200, 8));
    let prevY = 192;
    for (const [, c1y, , c2y, , y] of segs) {
      const lo = Math.min(prevY, y) - 1e-6;
      const hi = Math.max(prevY, y) + 1e-6;
      for (const c of [c1y, c2y]) {
        expect(c).toBeGreaterThanOrEqual(lo);
        expect(c).toBeLessThanOrEqual(hi);
      }
      prevY = y;
    }
  });
  it('누적값이라 넘침이 없다 — 제어점 y 가 이웃한 두 점 사이에 머문다(단조 보존)', () => {
    const segs = ctrl(sparklinePath([0, 2, 50, 52, 53, 90], 1000, 200, 8));
    let prevY = 192;
    for (const [, c1y, , c2y, , y] of segs) {
      const lo = Math.min(prevY, y) - 1e-6;
      const hi = Math.max(prevY, y) + 1e-6;
      expect(c1y).toBeGreaterThanOrEqual(lo);
      expect(c1y).toBeLessThanOrEqual(hi);
      expect(c2y).toBeGreaterThanOrEqual(lo);
      expect(c2y).toBeLessThanOrEqual(hi);
      prevY = y;
    }
  });
  it('M 으로 시작하고 점 수 − 1 개의 C 세그먼트', () => {
    const d = sparklinePath([0, 10, 30, 60]);
    expect(d.startsWith('M')).toBe(true);
    expect(d.match(/C/g)?.length).toBe(3);
  });
  it('첫 점은 좌측 하단, 마지막 점은 우측 상단(값이 클수록 y 가 작다)', () => {
    const d = sparklinePath([0, 100], 1000, 200, 8);
    expect(d).toMatch(/^M0,192/);
    expect(d).toMatch(/1000,8$/);
  });
  it('값이 1개면 수평선 하나', () => {
    const d = sparklinePath([42], 1000, 200, 8);
    expect(d).toBe('M0,192 L1000,192');
  });
  it('모든 값이 같으면 수평선(0 으로 나누지 않는다)', () => {
    const d = sparklinePath([5, 5, 5]);
    expect(d).not.toContain('NaN');
  });
});

describe('sparklinePoints · scrubPoints · nearestIndex — 스크럽(v3)', () => {
  it('점은 값 수만큼, x 는 등간격, 큰 값이 위', async () => {
    const { sparklinePoints } = await import('./sparkline');
    const pts = sparklinePoints([0, 50, 100]);
    expect(pts.map((p) => p[0])).toEqual([0, 500, 1000]);
    expect(pts[0][1]).toBeGreaterThan(pts[2][1]);
    expect(sparklinePoints([])).toEqual([]);
  });
  it('scrubPoints — 같은 시작일 과정은 한 점에 묶인다', async () => {
    const { scrubPoints } = await import('./sparkline');
    const pts = scrubPoints([
      { date: '2026.09.28 ~ 10.08', hours: '64h', t: 'a' },
      { date: '2024', hours: '40h', t: 'b' },
      { date: '2026.09.28 ~ 10.15', hours: '6h+', t: 'c' },
    ]);
    expect(pts.map((p) => p.key)).toEqual(['2024.01.01', '2026.09.28']);
    expect(pts[1].courses.map((c) => c.t)).toEqual(['a', 'c']);
    expect(pts[1].total).toBe(110);
  });
  it('nearestIndex — 비율을 가장 가까운 점으로, 범위 밖은 클램프', async () => {
    const { nearestIndex } = await import('./sparkline');
    expect(nearestIndex(0, 5)).toBe(0);
    expect(nearestIndex(0.49, 3)).toBe(1);
    expect(nearestIndex(1.4, 5)).toBe(4);
    expect(nearestIndex(-1, 5)).toBe(0);
    expect(nearestIndex(0.5, 0)).toBe(-1);
    expect(nearestIndex(0.9, 1)).toBe(0);
  });
});


describe('axisLabel · tooltipShift — 차트 양끝 날짜 · 툴팁 정렬(v4)', () => {
  it('axisLabel — 시작일의 연 · 월만(원래 날짜 문자열에서 자른다)', () => {
    expect(axisLabel('2026.10.13 ~ 10.22')).toBe('2026.10');
    expect(axisLabel('2024')).toBe('2024');
  });
  it('tooltipShift — 점 위치 비율만큼 툴팁을 자기 폭 기준으로 당긴다 → 툴팁이 차트보다 좁으면 어느 점에서도 차트 밖으로 나가지 않는다', () => {
    expect(tooltipShift(0)).toBe('0%');
    expect(tooltipShift(0.25)).toBe('-25%');
    expect(tooltipShift(0.625)).toBe('-62.5%');
    expect(tooltipShift(1)).toBe('-100%');
    // 차트 폭 358 · 툴팁 폭 320 일 때 툴팁 왼쪽 = 비율×358 − 비율×320 ∈ [0, 38] — 모든 비율에서 안쪽
    for (const r of [0, 0.125, 0.25, 0.5, 0.625, 0.75, 0.875, 1]) {
      const left = r * 358 - r * 320;
      expect(left).toBeGreaterThanOrEqual(0);
      expect(left + 320).toBeLessThanOrEqual(358);
    }
  });
});
