import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { LANDING, SECTION_IDS } from './content/landing';
import { courseFilterStore } from './filter/store';
import { Landing } from './landing';
import { scrollStore } from './scroll/store';

vi.mock('./scroll/scroll-driver', () => ({
  ScrollDriver: () => null,
}));

const LOCAL_LEAKS = join(__dirname, 'leaks.local.json');
const PRIVATE_WORDS: string[] = existsSync(LOCAL_LEAKS) ? JSON.parse(readFileSync(LOCAL_LEAKS, 'utf8')) : [];

afterEach(() => courseFilterStore.reset());

describe('Landing — 10섹션', () => {
  it('섹션 10개가 content 순서대로, 각자 id · landmark · 제목', () => {
    render(<Landing />);
    const sections = document.querySelectorAll('section[data-section]');
    expect([...sections].map((s) => s.id)).toEqual([...SECTION_IDS]);
    for (const s of sections) expect(s.querySelector('h1, h2')).not.toBeNull();
  });

  it('히어로 — h1 하나(이름), 역할, 소개 3줄, CTA 는 섹션 앵커 (v3: 배지 · 스크롤 화살표 없음)', () => {
    render(<Landing />);
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toHaveTextContent(LANDING.hero.name);
    for (const line of LANDING.hero.lines) expect(screen.getByText(line)).toBeInTheDocument();
    expect(document.querySelector('#top .landing-cue')).toBeNull();
    // 최근 강의 한 줄 — 시작일이 가장 늦은 과정, 강의 이력 앵커
    const recent = document.querySelector('#top [data-slot="hero-recent"]')!;
    expect(recent).toHaveAttribute('href', '#teaching');
    expect(recent).toHaveTextContent('AI-EXPERT PBL 멘토링 (3일)');
    expect(screen.getByRole('link', { name: '교육 문의하기' })).toHaveAttribute('href', '#contact');
    expect(screen.getByRole('link', { name: '교육 이력 보기' })).toHaveAttribute('href', '#teaching');
  });

  it('히어로 배경 영상(시안 D) — muted · loop · playsinline · poster, 장식(aria-hidden)', () => {
    render(<Landing />);
    const video = document.querySelector('video') as HTMLVideoElement;
    expect(video).not.toBeNull();
    expect(video).toHaveAttribute('src', '/hero/glaze-loop.mp4');
    expect(video).toHaveAttribute('poster', '/hero/glaze-poster.jpg');
    expect(video.muted).toBe(true);
    expect(video).toHaveAttribute('loop');
    expect(video).toHaveAttribute('playsinline');
    expect(video.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('히어로 v2.1 — slash 광선 4개(장식) · 역할 줄 캐럿 · Clients 한 줄', () => {
    render(<Landing />);
    const shards = document.querySelectorAll('#top [data-slot="shard"]');
    expect(shards).toHaveLength(4);
    for (const s of shards) expect(s.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(document.querySelector('#top .landing-caret')).not.toBeNull();
    expect(document.getElementById('top')).toHaveTextContent('노원 미래산업고');
  });

  it('숫자 v2.1 — 대표 숫자 1 + 스파크라인(주요 10개 과정 누적, 축 숫자 없음)', () => {
    render(<Landing />);
    const about = document.getElementById('about')!;
    const path = about.querySelector('svg[data-slot="sparkline"] path[data-slot="spark-path"]');
    expect(path?.getAttribute('d')).toMatch(/^M/);
    expect(about.querySelector('svg text')).toBeNull();
    expect(within(about).getByText(/주요 10개 과정 누적 교육 참여 시간/)).toBeInTheDocument();
    expect(about.querySelector('[data-slot="stat-lead"]')).toHaveTextContent('1,000');
  });

  it('숫자는 공개용 이력서 값 — 38 · 1,000+ · 1,200+ · 51 · 3', () => {
    render(<Landing />);
    const about = document.getElementById('about')!;
    const items = within(about).getAllByRole('listitem');
    expect(items).toHaveLength(5);
    // v2.1: 대표 숫자(1,000h+)가 맨 앞, 나머지는 원래 순서
    expect(items[0]).toHaveTextContent('1,000');
    expect(items[0]).toHaveTextContent('+');
    expect(items[1]).toHaveTextContent('38');
    expect(items[2]).toHaveTextContent('1,200');
    expect(items[3]).toHaveTextContent('51');
    expect(items[4]).toHaveTextContent('3');
    expect(within(about).getByText(/기업 · 기관 교육 참여 36곳/)).toBeInTheDocument();
  });

  it('제목 3개와 섹션 구성(칩 · 막대 14 · 강의 행 10 · 멘토링 5 · 경력 4 · 후기 2)', () => {
    render(<Landing />);
    expect(screen.getByRole('heading', { name: LANDING.expertise.title })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: LANDING.career.title })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: LANDING.contact.title })).toBeInTheDocument();
    // v3: 영문 대문자 소제목(eyebrow)은 없다
    expect(document.body.textContent).not.toMatch(/EXPERTISE & SKILLS|TEACHING PHILOSOPHY|DEVELOPER CAREER|AT A GLANCE/);
    expect(screen.getByText('Module Federation')).toBeInTheDocument();
    expect(document.querySelectorAll('#audience [data-slot="bar"]')).toHaveLength(14);
    expect(document.querySelectorAll('#teaching [data-course-row]')).toHaveLength(10);
    expect(document.querySelectorAll('#teaching [data-course-row] .landing-caret')).toHaveLength(10);
    expect(document.getElementById('teaching')).not.toHaveTextContent('옆으로 넘겨');
    for (const m of LANDING.mentoring.items) expect(screen.getByText(m.title)).toBeInTheDocument();
    expect(document.querySelectorAll('#career ol > li')).toHaveLength(4);
    for (const q of LANDING.feedback.quotes) expect(screen.getByText(q.quote)).toBeInTheDocument();
  });

  it('철학 문장은 단어 span 으로 쪼개져 진행도 하이라이트 대상이 된다', () => {
    render(<Landing />);
    const words = document.querySelectorAll('#philosophy [data-word]');
    expect(words.length).toBe(LANDING.philosophy.sentence.split(' ').length);
  });

  it('인트로(DayDream 식) — 섹션이 아닌 문장 블록, 단어 + 장식 칩이 한 줄로 이어지고 칩은 스크린리더에서 숨는다', () => {
    render(<Landing />);
    const intro = document.querySelector('[data-slot="intro"]')!;
    expect(intro).not.toBeNull();
    expect(intro.closest('section[data-section]')).toBeNull();
    // 히어로 바로 다음, 소개 섹션 앞
    expect(document.getElementById('top')!.nextElementSibling).toBe(intro);
    const chips = LANDING.intro.filter((s) => 'chip' in s);
    expect(intro.querySelectorAll('[data-slot="intro-chip"]')).toHaveLength(chips.length);
    for (const c of intro.querySelectorAll('[data-slot="intro-chip"]')) expect(c).toHaveAttribute('aria-hidden', 'true');
    const text = LANDING.intro.flatMap((s) => ('chip' in s ? [] : s.text.split(/\s+/).filter(Boolean))).join(' ');
    expect(intro.textContent!.replace(/\s+/g, ' ').trim()).toBe(text);
    expect(intro.querySelectorAll('[data-em="true"]').length).toBeGreaterThan(0);
  });

  it('히어로 배경 레이어는 디졸브 래퍼 하나에 묶인다(스크롤로 페이지색에 녹는다)', () => {
    render(<Landing />);
    const bg = document.querySelector('#top [data-slot="hero-bg"]')!;
    expect(bg).toHaveAttribute('aria-hidden', 'true');
    expect(bg.querySelector('[data-slot="hero-video"]')).not.toBeNull();
  });

  it('강의 행 · 경력 — 고정폭 메타 라벨(산업군 · 대상 · 도구 / 스택)', () => {
    render(<Landing />);
    const first = document.querySelector('#teaching [data-course-row] [data-slot="meta"]')!;
    const c = LANDING.teaching.courses[0];
    expect(first).toHaveTextContent(`${c.industry} · ${c.target} · ${c.tool}`);
    expect(document.querySelectorAll('#career [data-slot="meta"]')).toHaveLength(LANDING.career.items.filter((i) => 'stack' in i && i.stack).length);
  });

  it('연락처 — 새 이메일 mailto, 외부 링크 noopener', () => {
    render(<Landing />);
    expect(screen.getByRole('link', { name: LANDING.contact.openMail })).toHaveAttribute('href', 'mailto:sangwon.lee@buddle.it.kr');
    expect(screen.getByRole('button', { name: /이메일 주소 복사: sangwon\.lee@buddle\.it\.kr/ })).toBeInTheDocument();
    const gh = screen.getByRole('link', { name: 'GitHub' });
    expect(gh).toHaveAttribute('href', 'https://github.com/buddle6091');
    expect(gh).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('비공개 원칙 — (로컬 목록이 있으면) 고객사 실명 · 전화번호 · 생년월일 · 옛 이메일이 없다', () => {
    const { container } = render(<Landing />);
    const text = container.textContent ?? '';
    // 고객사 실명 목록 자체가 비공개 정보 → 로컬 전용 leaks.local.json(gitignore)이 있을 때만 검사한다(캘린더 테스트와 같은 방식)
    for (const name of PRIVATE_WORDS) expect(text, name).not.toContain(name);
    expect(text).not.toMatch(/010[- ]?\d{4}[- ]?\d{4}/);
    expect(text).not.toMatch(/1998/);
    expect(text).not.toContain('naver.com');
  });

  it('expanded(≥1024) — 3D 캔버스 없이 영상 배경만, 리빌 요소 다수', async () => {
    const spy = vi.spyOn(window, 'matchMedia').mockImplementation(
      (q: string) =>
        ({
          matches: q === '(min-width: 1024px)',
          media: q,
          onchange: null,
          addListener: () => undefined,
          removeListener: () => undefined,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          dispatchEvent: () => false,
        }) as MediaQueryList,
    );
    render(<Landing />);
    // 3D 히어로(행성)는 2026-12-11 제거 — 어떤 폭에서도 canvas 가 없다
    expect(document.querySelector('#top canvas, [data-slot="hero-canvas"]')).toBeNull();
    expect(document.querySelector('#top [data-slot="hero-video"]')).not.toBeNull();
    expect(document.querySelectorAll('[data-reveal]').length).toBeGreaterThan(10);
    // 멘토링 캐러셀(2026-12-23) — expanded 에서만 sticky 스테이지 + 가로 트랙 + 장 5 + 페이지 버튼 5. 겹치는 스택은 없다
    expect(document.querySelector('#mentoring [data-stack]')).toBeNull();
    const carousel = document.querySelector<HTMLElement>('#mentoring [data-carousel]')!;
    expect(carousel).not.toBeNull();
    expect(carousel).toHaveAttribute('aria-roledescription', 'carousel');
    const slides = carousel.querySelectorAll<HTMLElement>('[data-carousel-slide]');
    expect(slides).toHaveLength(5);
    expect(slides[2]).toHaveAttribute('aria-roledescription', 'slide');
    expect(slides[2]).toHaveAttribute('aria-label', '3 / 5');
    // 모든 장의 글은 DOM 에 있다(크롤러 · 스크린리더)
    for (const m of LANDING.mentoring.items) expect(within(carousel).getByText(m.title)).toBeInTheDocument();
    expect(carousel.querySelectorAll('[data-carousel-slide][data-active]')).toHaveLength(1);
    const dots = within(carousel).getAllByRole('button');
    expect(dots).toHaveLength(5);
    expect(dots.filter((d) => d.getAttribute('aria-current') === 'true')).toHaveLength(1);
    // 페이지 버튼 → 그 장 구간으로 부드럽게 스크롤
    const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
    fireEvent.click(dots[3]);
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ behavior: 'smooth' }));
    scrollTo.mockRestore();
    scrollStore.set(0.5, 1234);
    await new Promise((r) => setTimeout(r, 50));
    expect(carousel.querySelectorAll('[data-carousel-slide][data-active]')).toHaveLength(1);
    spy.mockRestore();
  });

  it('compact·medium(<1024) — 멘토링은 캐러셀 없이 번호 목록(5)', () => {
    render(<Landing />);
    expect(document.querySelector('#mentoring [data-carousel]')).toBeNull();
    expect(document.querySelectorAll('#mentoring [data-slot="mentoring-list"] > li')).toHaveLength(5);
    for (const m of LANDING.mentoring.items) expect(screen.getByText(m.title)).toBeInTheDocument();
  });

  it('compact·medium(<1024) — 3D 캔버스 없이 영상 배경만', () => {
    render(<Landing />);
    expect(document.querySelector('#top canvas, [data-slot="hero-canvas"]')).toBeNull();
    expect(document.querySelector('[data-slot="hero-video"]')).not.toBeNull();
  });

  it('v3 강의 필터 — 대상 칩으로 행을 거르고 결과 수를 알린다, 「전체」로 되돌린다', () => {
    render(<Landing />);
    const teaching = document.getElementById('teaching')!;
    const rows = () => teaching.querySelectorAll('[data-course-row]');
    const count = teaching.querySelector('[data-slot="course-count"]')!;
    expect(count).toHaveTextContent('전체 10개');
    expect(count).toHaveAttribute('aria-live', 'polite');
    const exec = within(teaching).getByRole('button', { name: '임원' });
    fireEvent.click(exec);
    expect(exec).toHaveAttribute('aria-pressed', 'true');
    expect(rows()).toHaveLength(1);
    expect(count).toHaveTextContent('10개 중 1개');
    // 번호는 원래 순서 그대로(3번째 과정)
    expect(rows()[0]).toHaveTextContent('03');
    fireEvent.click(within(teaching).getByRole('button', { name: '전체' }));
    expect(rows()).toHaveLength(10);
  });

  it('v3 산업군 막대 연동 — 강의 행이 있는 막대만 #teaching 링크, 누르면 그 산업군으로 걸러진다', () => {
    render(<Landing />);
    const links = document.querySelectorAll<HTMLAnchorElement>('#audience [data-bar-link]');
    // 전자/반도체 · 노원 미래산업고 · 그룹 연수원 · 제조/배터리 — 나머지 10개는 정적
    expect(links).toHaveLength(4);
    for (const a of links) expect(a).toHaveAttribute('href', '#teaching');
    const semi = screen.getByRole('link', { name: /전자\/반도체 329시간 — 교육 이력 4건 보기/ });
    fireEvent.click(semi);
    const teaching = document.getElementById('teaching')!;
    expect(teaching.querySelectorAll('[data-course-row]')).toHaveLength(4);
    expect(semi).toHaveAttribute('aria-current', 'true');
    // 산업군 칩으로 해제
    // 고르지 않은 막대 13개는 트랙이 흐려진다
    expect(document.querySelectorAll('#audience [data-dim="true"]')).toHaveLength(13);
    fireEvent.click(within(teaching).getByRole('button', { name: '산업군 전자/반도체 필터 해제' }));
    expect(teaching.querySelectorAll('[data-course-row]')).toHaveLength(10);
    // 칩이 사라져도 포커스는 「전체」 칩에 남는다
    expect(within(teaching).getByRole('button', { name: '전체' })).toHaveFocus();
  });

  it('v3 전문 분야 — 분야 이름은 토글 버튼, 하나만 눌린다', () => {
    render(<Landing />);
    const dev = screen.getByRole('button', { name: /개발 스택/ });
    const ai = screen.getByRole('button', { name: /AI · AX/ });
    expect(dev).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(dev);
    expect(dev).toHaveAttribute('aria-pressed', 'true');
    // 고른 분야만 또렷, 나머지 둘은 흐림 표시(data-dim)
    const groups = [...document.querySelectorAll('#expertise [data-expertise-group]')];
    expect(groups.map((g) => g.getAttribute('data-dim'))).toEqual(['false', 'true', 'true']);
    fireEvent.click(ai);
    expect(dev).toHaveAttribute('aria-pressed', 'false');
    expect(ai).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(ai);
    expect(ai).toHaveAttribute('aria-pressed', 'false');
    // 유리 카드 · 칩이 아니다
    expect(document.querySelector('#expertise [data-slot="card"]')).toBeNull();
  });

  it('v3 경력 — 불릿 6개는 3개만 보이고 「나머지 3개 더 보기」로 편다', () => {
    render(<Landing />);
    const first = document.querySelector('#career ol > li')!;
    expect(first.querySelectorAll('ul > li')).toHaveLength(3);
    const more = within(first as HTMLElement).getByRole('button', { name: '나머지 3개 더 보기' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(more);
    expect(first.querySelectorAll('ul > li')).toHaveLength(6);
    expect(within(first as HTMLElement).getByRole('button', { name: '접기' })).toHaveAttribute('aria-expanded', 'true');
    // 불릿이 적은 항목에는 버튼이 없다
    expect(document.querySelectorAll('#career ol > li button')).toHaveLength(1);
  });

  it('v3 스파크라인 스크럽 — slider, 기본은 가장 최근 점, 좌우 화살표로 이동, 누적 합 숫자는 보여주지 않는다', () => {
    render(<Landing />);
    const slider = screen.getByRole('slider', { name: '과정 시작일 순으로 살펴보기' });
    const readout = document.querySelector('#about [data-slot="spark-readout"]')!;
    expect(slider).toHaveAttribute('aria-valuemax', '9'); // 10개 과정, 같은 시작일 2개가 한 점
    expect(slider).toHaveAttribute('aria-valuenow', '9');
    expect(readout).toHaveTextContent('AI-EXPERT PBL 멘토링 (3일)');
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(slider).toHaveAttribute('aria-valuenow', '1');
    expect(readout).toHaveTextContent('파이썬 기초 과정 및 데이터 시각화 교육');
    fireEvent.keyDown(slider, { key: 'ArrowLeft' });
    expect(slider).toHaveAttribute('aria-valuenow', '1');
    expect(readout.textContent).not.toMatch(/누적/);
    expect(document.querySelector('#about svg text')).toBeNull();
  });

  it('v4 차트 — 그라데이션 영역 · 중간 점 없이 매끈한 곡선 · 활성 점이 선택을 따라가고, 툴팁(readout)이 그 점 위에 붙는다', () => {
    render(<Landing />);
    const about = document.getElementById('about')!;
    const slider = screen.getByRole('slider', { name: '과정 시작일 순으로 살펴보기' });
    expect(about.querySelector('svg [data-slot="spark-area"]')?.getAttribute('d')).toMatch(/Z$/);
    // 과정별 점은 이질감이 있어 뺐다(사용자 피드백) — 고른 점 하나만 보인다
    expect(about.querySelectorAll('[data-slot="spark-dot"]')).toHaveLength(0);
    const active = about.querySelector<HTMLElement>('[data-slot="spark-active"]')!;
    const readout = about.querySelector<HTMLElement>('[data-slot="spark-readout"]')!;
    expect(readout.style.transform).toBe('translate(-100%, -100%)');
    const lastLeft = readout.style.left;
    const lastActive = active.style.left;
    fireEvent.keyDown(slider, { key: 'Home' });
    expect(readout.style.transform).toBe('translate(0%, -100%)');
    expect(readout.style.left).toBe('0%');
    expect(readout.style.left).not.toBe(lastLeft);
    expect(active.style.left).toBe('0%');
    expect(active.style.left).not.toBe(lastActive);
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    fireEvent.keyDown(slider, { key: 'ArrowRight' });
    // 가운데 구간도 비율만큼만 당긴다(가운데 정렬이면 좁은 화면에서 잘렸다 — qa 390 실측)
    expect(readout.style.transform).toBe('translate(-25%, -100%)');
    // 양끝 날짜만(값 축 숫자 없음)
    expect([...about.querySelectorAll('[data-slot="spark-axis"] span')].map((e) => e.textContent)).toEqual(['2024', '2026.10']);
  });

  it('v3 이메일 복사 — 클립보드에 주소를 넣는다', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<Landing />);
    fireEvent.click(screen.getByRole('button', { name: /이메일 주소 복사/ }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith('sangwon.lee@buddle.it.kr'));
  });

  it('v3 이메일 복사 — 클립보드를 쓸 수 없으면 mailto 로 넘긴다', async () => {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) }, configurable: true });
    const assign = vi.fn();
    const original = window.location;
    Object.defineProperty(window, 'location', { value: { ...original, assign }, configurable: true });
    render(<Landing />);
    fireEvent.click(screen.getByRole('button', { name: /이메일 주소 복사/ }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('mailto:sangwon.lee@buddle.it.kr'));
    Object.defineProperty(window, 'location', { value: original, configurable: true });
  });

  it('역할 표기 — 메인 강사로 읽히는 표현이 없다(멘토링 외에는 기술 강사 · 실습 지도로 참여)', () => {
    const { container } = render(<Landing />);
    const text = container.textContent ?? '';
    for (const phrase of ['가르칩니다', '강의했습니다', '강의를 합니다', '강의를 진행', '담당 기업', '담당 과정', '출강', '맡아 봤습니다', '과정을 짭니다']) {
      expect(text, phrase).not.toContain(phrase);
    }
    expect(document.getElementById('teaching')).toHaveTextContent(LANDING.teaching.roleNote);
  });

  it('역량 표기(2026-12-23) — 커리큘럼 설계 · 메인 강의 역량을 "할 수 있다" 로 알리고, 지난 과정은 여전히 기술 강사 참여로 적는다', () => {
    render(<Landing />);
    const note = document.querySelector<HTMLElement>('#teaching [data-slot="lead-note"]')!;
    expect(note).not.toBeNull();
    expect(note).toHaveTextContent('커리큘럼 설계');
    expect(note).toHaveTextContent('메인 강의');
    // 역량은 할 수 있다는 형태로만 — 과거에 메인 강사로 진행했다고 읽히지 않게
    expect(note.textContent).toMatch(/수 있습니다|수 있어요/);
    // 근거는 기존 값만(참여 과정 수 · NCS 확인강사 자격)
    expect(note).toHaveTextContent(`${LANDING.about.stats.find((s) => s.unit === '과정')!.value}개 과정`);
    expect(note).toHaveTextContent('NCS 확인강사');
    expect(document.getElementById('teaching')).toHaveTextContent(LANDING.teaching.roleNote);
    // 히어로 · 문의도 같은 메시지
    expect(document.getElementById('top')).toHaveTextContent('커리큘럼 설계');
    expect(document.getElementById('contact')).toHaveTextContent('커리큘럼 설계');
  });

  it('liquid glass — 히어로 보조 CTA · 문의 링크 · 우측 섹션 점이 GlassSurface(젤리 · 등장은 Reveal 이 맡음)', () => {
    render(<Landing />);
    const cta = screen.getByRole('link', { name: LANDING.hero.ctas[1].label });
    expect(cta).toHaveAttribute('data-slot', 'glass-surface');
    expect(cta).toHaveAttribute('data-interactive', 'true');
    expect(cta).toHaveAttribute('data-appear', 'false');
    expect(cta).toHaveAttribute('data-backdrop', 'medium');
    expect(screen.getByRole('link', { name: 'GitHub' })).toHaveAttribute('data-slot', 'glass-surface');
    expect(screen.getByRole('navigation', { name: '페이지 섹션' })).toHaveAttribute('data-slot', 'glass-surface');
  });
});
