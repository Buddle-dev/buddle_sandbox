'use client';

import * as React from 'react';

import { cn } from '@sandbox/ui/lib/utils';

import { LANDING, type Stat } from '../content/landing';
import { axisLabel, nearestIndex, scrubPoints, sparklinePath, sparklinePoints, tooltipShift } from '../fx/sparkline';
import { useInView } from '../observe/use-in-view';
import { Reveal, Section } from './section';
import { easeOutQuart, formatNumber, useCountUp } from './use-count-up';

/** 대표 숫자 index — 1,000h+ 누적 강의 시간(slash Downloads 의 160px 숫자 자리) */
const LEAD = 1;

/** slash 식 맨몸 타이포 — 카드 없이 숫자 + 라벨. lead 는 display→display-xl, 나머지는 h1→display. */
function StatFigure({ stat, index, active, lead }: { stat: Stat; index: number; active: boolean; lead: boolean }) {
  const n = useCountUp(stat.value, active, 1600, easeOutQuart);
  return (
    <Reveal index={index} as="li" className={cn('flex list-none flex-col gap-1', lead && 'col-span-2 medium:col-span-3 expanded:col-span-1')}>
      <p
        data-slot={lead ? 'stat-lead' : 'stat'}
        className={cn(
          // block p 는 nowrap 인데도 단위 span 뒤 `+` 가 다음 줄로 내려갔다(1024~1439 실측) → inline 배치를 flex 로 고정
          'flex items-baseline tabular-nums whitespace-nowrap text-fg-default',
          lead ? 'text-display expanded:text-display-xl' : 'text-h1 expanded:text-display',
        )}
      >
        {formatNumber(n)}
        <span className={cn('font-bold text-accent-default', lead ? 'text-h2 expanded:text-h1' : 'text-h3')}>{stat.unit}</span>
        {stat.plus && (
          <span className={cn('ml-0.5 font-bold text-accent-default', lead ? 'text-h2 expanded:text-h1' : 'text-h3')} aria-label="이상">
            +
          </span>
        )}
      </p>
      <p className="text-body text-fg-muted">{stat.label}</p>
    </Reveal>
  );
}

/** 차트 좌표계 — SVG 는 preserveAspectRatio=none 이라 이 좌표가 곧 가로 · 세로 % 다 */
const W = 1000;
const H = 200;
const PAD = 14;
const BASE = H - 2;

/**
 * 주요 과정 누적 교육 참여 시간 추세 — 값 축 숫자 없음(규칙 5). 추세 · 날짜 · 과정의 원래 값만.
 * v4(2026-12-10): 얇은 검은 선 → 토큰 그라데이션 영역 차트(산업군 막대와 같은 accent → tertiary).
 *   과정마다 점, 고른 점은 후광 + 아래로 가는 가이드, 그 점 위에 유리 툴팁(= readout)이 따라붙는다.
 *   커서(또는 좌우 화살표 · Home · End)로 고른다. 기본은 가장 최근 점. 누적 합은 높이로만 보여준다.
 *   스크럽은 장식 효과가 아니라 입력 컨트롤(role=slider)이라 규칙 4 의 fine-pointer 한정에서 뺀다 — 터치는 탭으로 고른다.
 */
function Sparkline() {
  const courses = LANDING.teaching.courses;
  const points = React.useMemo(() => scrubPoints(courses), [courses]);
  const totals = React.useMemo(() => points.map((p) => p.total), [points]);
  const d = React.useMemo(() => sparklinePath(totals, W, H, PAD), [totals]);
  const xy = React.useMemo(() => sparklinePoints(totals, W, H, PAD), [totals]);
  const [index, setIndex] = React.useState(points.length - 1);
  const uid = React.useId().replace(/:/g, '');
  const n = courses.length;
  const caption = `주요 ${n}개 과정 누적 교육 참여 시간 추이 (전체 1,000h+ 중 일부 · 값 축 생략)`;
  const current = points[index];
  const readout = current ? current.courses.map((c) => `${c.date} · ${c.title} · ${c.hours}`).join(' / ') : '';
  const [px, py] = xy[index] ?? [0, BASE];
  const ratio = px / W;
  const first = points[0]?.courses[0];
  const last = points[points.length - 1]?.courses[0];

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    if (r.width === 0) return;
    const i = nearestIndex((e.clientX - r.left) / r.width, points.length);
    if (i >= 0) setIndex(i);
  };
  const onKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const end = points.length - 1;
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: end }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setIndex(Math.min(end, Math.max(0, next)));
  };

  return (
    <Reveal index={6} as="figure" className="flex flex-col gap-3">
      <div
        role="slider"
        tabIndex={0}
        aria-label="과정 시작일 순으로 살펴보기"
        aria-valuemin={1}
        aria-valuemax={points.length}
        aria-valuenow={index + 1}
        aria-valuetext={readout}
        data-slot="spark-scrub"
        onPointerMove={onPointerMove}
        onPointerDown={onPointerMove}
        onKeyDown={onKeyDown}
        className="focus-ring relative mt-28 cursor-crosshair touch-pan-y rounded-md"
      >
        {/* 선 · 영역만 SVG(가로세로 따로 늘어난다). 점 · 가이드 · 툴팁은 HTML 이라 폭이 줄어도 크기가 그대로다(390 실측) */}
        <svg
          data-slot="sparkline"
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={caption}
          className="landing-spark block h-40 w-full overflow-visible medium:h-56"
        >
          <defs>
            <linearGradient id={`${uid}-stroke`} x1="0" y1="0" x2={W} y2="0" gradientUnits="userSpaceOnUse">
              <stop offset="0" style={{ stopColor: 'var(--bs-color-accent-default)' }} />
              <stop offset="1" style={{ stopColor: 'var(--bs-color-accent-tertiary)' }} />
            </linearGradient>
            <linearGradient id={`${uid}-area`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" style={{ stopColor: 'var(--bs-color-accent-default)', stopOpacity: 0.22 }} />
              <stop offset="1" style={{ stopColor: 'var(--bs-color-accent-tertiary)', stopOpacity: 0 }} />
            </linearGradient>
          </defs>
          <line x1="0" y1={BASE} x2={W} y2={BASE} className="stroke-border-default" strokeWidth="1" vectorEffect="non-scaling-stroke" />
          <path data-slot="spark-area" d={`${d} L${W},${BASE} L0,${BASE} Z`} fill={`url(#${uid}-area)`} />
          <path
            data-slot="spark-path"
            d={d}
            fill="none"
            stroke={`url(#${uid}-stroke)`}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </svg>

        <div aria-hidden="true" className="landing-spark-cursor pointer-events-none absolute inset-0">
          {xy.map(([x, y], i) => (
            <span
              key={points[i].key}
              data-slot="spark-dot"
              className={cn(
                'absolute size-2.5 -translate-1/2 rounded-full border-2 border-accent-default bg-bg-page',
                'transition-opacity duration-[var(--bs-motion-control)] ease-bs motion-reduce:transition-none',
                i === index && 'opacity-0',
              )}
              style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }}
            />
          ))}
          <span
            data-slot="spark-active"
            className="landing-spark-active absolute w-0"
            style={{ left: `${ratio * 100}%`, top: `${(py / H) * 100}%`, bottom: `${((H - BASE) / H) * 100}%` }}
          >
            <span className="absolute inset-y-0 left-0 border-l border-dashed border-accent-default opacity-50" />
            <span className="absolute top-0 left-0 size-8 -translate-1/2 rounded-full bg-accent-default opacity-15" />
            <span className="absolute top-0 left-0 size-3.5 -translate-1/2 rounded-full border-2 border-bg-page bg-accent-default shadow-sm" />
          </span>
        </div>

        <div
          data-slot="spark-readout"
          aria-hidden="true"
          className="landing-spark-cursor landing-spark-tip pointer-events-none absolute w-max max-w-full pb-5 medium:max-w-sm"
          style={{ left: `${ratio * 100}%`, top: `${(py / H) * 100}%`, transform: `translate(${tooltipShift(ratio)}, -100%)` }}
        >
          <div className="glass-solid flex flex-col gap-1.5 rounded-md px-3.5 py-2.5">
            {current?.courses.map((c) => (
              <p key={c.title} className="flex flex-col gap-0.5 text-body-sm">
                <span className="flex items-baseline gap-2">
                  <span className="font-mono text-caption tabular-nums text-fg-muted">{c.date}</span>
                  <span className="font-mono text-label font-semibold tabular-nums text-fg-link">{c.hours}</span>
                </span>
                {/* 두 줄까지 — 툴팁 높이에 상한을 둬 위쪽 여백(mt-28) 안에 머문다(같은 시작일 2과정이 최대) */}
                <span className="line-clamp-2 font-semibold text-fg-default">{c.title}</span>
              </p>
            ))}
          </div>
        </div>
      </div>
      <div data-slot="spark-axis" aria-hidden="true" className="flex justify-between font-mono text-caption tabular-nums text-fg-muted">
        <span>{first && axisLabel(first.date)}</span>
        <span>{last && axisLabel(last.date)}</span>
      </div>
      <figcaption className="text-body text-fg-muted">{caption}</figcaption>
    </Reveal>
  );
}

function StatsBody() {
  const a = LANDING.about;
  const [ref, active] = useInView<HTMLUListElement>({ threshold: 0.3 });
  // lead 를 맨 앞에 두고 나머지는 원래 순서 — 값·개수(5) 는 그대로
  const ordered = [a.stats[LEAD], ...a.stats.filter((_, i) => i !== LEAD)];
  return (
    <>
      <ul ref={ref} data-stats className="grid grid-cols-2 items-baseline gap-x-6 gap-y-8 medium:grid-cols-3 expanded:grid-cols-[2fr_1fr_1fr_1fr_1fr]">
        {ordered.map((s, i) => (
          <StatFigure key={s.label} stat={s} index={i} active={active} lead={i === 0} />
        ))}
      </ul>
      <Sparkline />
      <Reveal index={7} as="p" className="text-body text-fg-muted">
        <span className="font-semibold text-fg-default">{a.clientsLabel}</span>
        <span className="mx-2" aria-hidden="true" />
        {a.clientsLine}
      </Reveal>
    </>
  );
}

export function About() {
  return (
    <Section id="about" title={LANDING.about.title} className="pt-16 pb-28">
      <div className="flex flex-col gap-10">
        <StatsBody />
      </div>
    </Section>
  );
}
