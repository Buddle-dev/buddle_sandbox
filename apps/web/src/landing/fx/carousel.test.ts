import { describe, expect, it } from 'vitest';

import { carouselIndex, carouselJumpY, carouselProgress, carouselTrackX } from './carousel';

describe('carouselProgress — 섹션 안에서 스테이지가 sticky 로 머무는 구간의 진행도 0~1', () => {
  const vh = 1000;
  it('섹션 top 이 뷰포트 top 에 닿기 전엔 0, 섹션 끝(높이 − vh)에서 1', () => {
    expect(carouselProgress(5000, 4000, vh, 0)).toBe(0);
    expect(carouselProgress(5000, 4000, vh, 5000)).toBe(0);
    expect(carouselProgress(5000, 4000, vh, 5000 + 1500)).toBeCloseTo(0.5);
    expect(carouselProgress(5000, 4000, vh, 5000 + 3000)).toBe(1);
    expect(carouselProgress(5000, 4000, vh, 99999)).toBe(1);
  });
  it('섹션이 뷰포트보다 낮으면(스크롤 구간 0) 0 — 첫 장에 머물고 0 으로 나누지 않는다', () => {
    expect(carouselProgress(0, 800, vh, 0)).toBe(0);
    expect(carouselProgress(0, 800, vh, 500)).toBe(0);
  });
});

describe('carouselIndex — 진행도를 n 등분해 지금 보일 장', () => {
  it('구간마다 한 장씩, 끝(1)은 마지막 장', () => {
    expect(carouselIndex(0, 5)).toBe(0);
    expect(carouselIndex(0.19, 5)).toBe(0);
    expect(carouselIndex(0.2, 5)).toBe(1);
    expect(carouselIndex(0.5, 5)).toBe(2);
    expect(carouselIndex(0.99, 5)).toBe(4);
    expect(carouselIndex(1, 5)).toBe(4);
  });
  it('범위를 벗어난 값 · 빈 목록에도 안전하다', () => {
    expect(carouselIndex(-1, 5)).toBe(0);
    expect(carouselIndex(2, 5)).toBe(4);
    expect(carouselIndex(0.5, 0)).toBe(0);
  });
});

describe('carouselJumpY — i 번째 장으로 가는 스크롤 위치(그 장 구간의 가운데)', () => {
  it('구간 가운데로 보내고, 되읽으면 같은 장이다', () => {
    const top = 5000;
    const h = 4000;
    const vh = 1000;
    for (let i = 0; i < 5; i++) {
      const y = carouselJumpY(i, 5, top, h, vh);
      expect(carouselIndex(carouselProgress(top, h, vh, y), 5)).toBe(i);
    }
    expect(carouselJumpY(0, 5, top, h, vh)).toBe(5300);
  });
  it('스크롤 구간이 없으면 섹션 top', () => {
    expect(carouselJumpY(3, 5, 200, 800, 1000)).toBe(200);
  });
});

describe('carouselTrackX — 트랙 이동량(장 폭 비율 + 간격)', () => {
  it('첫 장은 0, 이후는 (장 폭 + 간격) × i 만큼 왼쪽', () => {
    expect(carouselTrackX(0, 72, '1.5rem')).toBe('translate3d(0, 0, 0)');
    expect(carouselTrackX(2, 72, '1.5rem')).toBe('translate3d(calc(-2 * (72% + 1.5rem)), 0, 0)');
  });
});
