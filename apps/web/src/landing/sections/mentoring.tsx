'use client';

import * as React from 'react';

import { Card } from '@sandbox/ui/components/card';
import { cn } from '@sandbox/ui/lib/utils';

import { LANDING } from '../content/landing';
import { carouselIndex, carouselJumpY, carouselProgress, carouselTrackX } from '../fx/carousel';
import { MQ_EXPANDED, MQ_REDUCED_MOTION, useMedia } from '../observe/use-media';
import { scrollStore } from '../scroll/store';
import { Reveal, Section } from './section';

type Item = { title: string; body: string };

/** compact · medium · reduced-motion — 번호 붙은 평문 목록(v3). 캐러셀은 expanded 에서만 쓴다. */
function MentoringList({ items }: { items: readonly Item[] }) {
  return (
    <ol data-slot="mentoring-list" className="flex flex-col border-t border-border-default">
      {items.map((it, i) => (
        <Reveal key={it.title} index={i} as="li" className="grid list-none grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 border-b border-border-default py-6">
          <span className="font-mono text-label tabular-nums text-fg-link">{`0${i + 1}`}</span>
          <h3 className="text-h3 font-bold text-fg-default">{it.title}</h3>
          <p className="col-start-2 text-body text-fg-body">{it.body}</p>
        </Reveal>
      ))}
    </ol>
  );
}

/** 장 폭(트랙 폭 대비 %) · 장 사이 간격 — 다음 장이 오른쪽에 살짝 보여 "넘어간다" 는 걸 알린다 */
const SLIDE_PCT = 72;
const SLIDE_GAP = 'calc(var(--spacing) * 6)';

/**
 * 스크롤 캐러셀(2026-12-23, 겹쳐 쌓던 stack 대체). 섹션을 400svh 로 늘리고 스테이지를 sticky 로 고정,
 * 스크롤 진행도(scrollStore) → fx/carousel → 지금 장 번호. 장이 바뀔 때만 상태가 바뀌고(5번),
 * 트랙은 CSS transition 으로 한 번 미끄러진다. 스크롤을 가로채지 않는다(네이티브 스크롤 그대로, 규칙 3).
 * 아래 페이지 버튼은 그 장 구간의 가운데로 부드럽게 스크롤한다(앵커 이동과 같은 취급).
 */
function MentoringCarousel({ items }: { items: readonly Item[] }) {
  const stageRef = React.useRef<HTMLDivElement>(null);
  const [active, setActive] = React.useState(0);
  const n = items.length;

  const sectionBox = React.useCallback(() => {
    const section = stageRef.current?.closest('section');
    if (!section) return null;
    const r = section.getBoundingClientRect();
    return { top: r.top + window.scrollY, height: r.height };
  }, []);

  React.useEffect(() => {
    let raf = 0;
    const apply = () => {
      raf = 0;
      const box = sectionBox();
      if (!box) return;
      const p = carouselProgress(box.top, box.height, window.innerHeight, window.scrollY);
      setActive(carouselIndex(p, n));
    };
    const schedule = () => {
      if (!raf) raf = requestAnimationFrame(apply);
    };
    schedule();
    const unsub = scrollStore.subscribe(schedule);
    window.addEventListener('resize', schedule);
    return () => {
      unsub();
      window.removeEventListener('resize', schedule);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [n, sectionBox]);

  const jump = (i: number) => {
    const box = sectionBox();
    if (!box) return;
    window.scrollTo({ top: carouselJumpY(i, n, box.top, box.height, window.innerHeight), behavior: 'smooth' });
  };

  return (
    <div
      ref={stageRef}
      data-carousel
      role="region"
      aria-roledescription="carousel"
      aria-label="멘토링 주제"
      className="sticky top-[var(--bs-layout-topbar-h)] flex h-[calc(100svh-var(--bs-layout-topbar-h))] w-full flex-col justify-center gap-8"
    >
      <div
        data-slot="carousel-track"
        className="landing-carousel-track flex w-full gap-6 will-change-transform"
        style={{ transform: carouselTrackX(active, SLIDE_PCT, SLIDE_GAP) }}
      >
        {items.map((it, i) => {
          const on = i === active;
          return (
            <div
              key={it.title}
              data-carousel-slide
              data-active={on ? '' : undefined}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} / ${n}`}
              className={cn('landing-carousel-slide shrink-0', on ? 'opacity-100' : 'scale-95 opacity-40')}
              style={{ flexBasis: `${SLIDE_PCT}%` }}
            >
              <Card variant="glass" className="h-[clamp(320px,50svh,440px)] justify-between gap-6 p-10">
                <span className="font-mono text-h3 tabular-nums text-fg-link">{`0${i + 1}`}</span>
                <div className="flex flex-col gap-4">
                  <h3 className="text-h1 font-bold text-fg-default">{it.title}</h3>
                  <p className="max-w-[52ch] text-body-lg text-fg-body">{it.body}</p>
                </div>
              </Card>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-5">
        <span aria-hidden="true" className="font-mono text-label tabular-nums text-fg-muted">
          {`0${active + 1} / 0${n}`}
        </span>
        <div className="flex items-center gap-1">
          {items.map((it, i) => (
            <button
              key={it.title}
              type="button"
              aria-label={`${i + 1}번째 주제: ${it.title}`}
              aria-current={i === active ? 'true' : undefined}
              onClick={() => jump(i)}
              className="focus-ring group rounded-full px-1 py-3"
            >
              <span
                className={cn(
                  'block h-1 rounded-full transition-[width,background-color] duration-[var(--bs-motion-surface)] ease-bs motion-reduce:transition-none',
                  i === active ? 'w-10 bg-fg-default' : 'w-5 bg-border-strong group-hover:bg-fg-muted',
                )}
              />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

export function Mentoring() {
  const m = LANDING.mentoring;
  const expanded = useMedia(MQ_EXPANDED);
  const reduced = useMedia(MQ_REDUCED_MOTION);
  const carousel = expanded && !reduced;
  return (
    <Section
      id="mentoring"
      title={
        <>
          {m.title}
          <span className="ml-2 align-top font-mono text-caption font-normal text-fg-muted">({m.items.length})</span>
        </>
      }
      lead={m.lead}
      // 다음 장은 콘텐츠 폭 밖(화면 끝)까지 보이게 두고, 가로 넘침은 섹션 전체 폭에서 자른다(clip 은 sticky 를 깨지 않는다)
      className={cn('pt-20', carousel && 'overflow-x-clip pb-0')}
      // sticky 는 containing block(inner div) 안에서만 머문다 → inner 를 늘려야 스테이지가 붙어 있다.
      // 400svh = 머무는 화면 100 + 장마다 60svh 스크롤(5장)
      innerClassName={cn(carousel && 'min-h-[400svh] gap-6')}
    >
      {carousel ? (
        <MentoringCarousel items={m.items} />
      ) : (
        <div>
          <MentoringList items={m.items} />
        </div>
      )}
    </Section>
  );
}
