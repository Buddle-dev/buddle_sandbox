import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CalendarView } from './calendar-view';

afterEach(() => vi.useRealTimers());

describe('CalendarView', () => {
  it('오늘(서울) 이 속한 달로 열리고, 오늘 칸과 목록에 "오늘" 표시', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-03T01:00:00Z')); // 서울 12월 3일 10시
    render(<CalendarView />);
    expect(await screen.findByRole('heading', { level: 2, name: '2026년 12월' })).toBeInTheDocument();
    expect(screen.getByText('18일 · 18회 · 2과정')).toBeInTheDocument();
    const group = document.getElementById('day-2026-12-03')!;
    expect(within(group).getByText('오늘')).toBeInTheDocument();
  });

  it('이전/다음 달 이동 — 해를 넘겨 2027년 3월(출강 불가 날이 있는 달)까지, 범위 끝에서는 버튼이 꺼진다', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-27T01:00:00Z'));
    render(<CalendarView />);
    expect(await screen.findByRole('heading', { level: 2, name: '2026년 11월' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '이전 달' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: '다음 달' }));
    expect(screen.getByRole('heading', { level: 2, name: '2026년 12월' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '다음 달' }));
    expect(screen.getByRole('heading', { level: 2, name: '2027년 1월' })).toBeInTheDocument();
    expect(screen.getByText('7일 · 7회 · 2과정')).toBeInTheDocument();
    expect(document.getElementById('day-2027-01-19')!.textContent).not.toMatch(/\d{1,2}:\d{2}/);
    fireEvent.click(screen.getByRole('button', { name: '다음 달' }));
    fireEvent.click(screen.getByRole('button', { name: '다음 달' }));
    expect(screen.getByRole('heading', { level: 2, name: '2027년 3월' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '다음 달' })).toBeDisabled();
  });

  it('날짜 칸은 일정이 있을 때만 누를 수 있고, 누르면 선택 표시 + 목록의 그 날로 이동', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-01T01:00:00Z'));
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<CalendarView />);
    await screen.findByRole('heading', { level: 2, name: '2026년 11월' });
    expect(screen.getByRole('button', { name: /11월 1일 일요일$/ })).toBeDisabled();
    const day = screen.getByRole('button', { name: '11월 3일 화요일, 교육 1건' });
    fireEvent.click(day);
    expect(day.closest('[role="gridcell"]')).toHaveAttribute('aria-selected', 'true');
    expect(scroll).toHaveBeenCalled();
  });

  it('목록 — 일반화한 과정명 · 메타 라벨 · 교육 내용, 시간 · 도구 없음, 기업은 넓은 업종으로만', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-01T01:00:00Z'));
    render(<CalendarView />);
    await screen.findByRole('heading', { level: 2, name: '2026년 11월' });
    const group = document.getElementById('day-2026-11-12')!;
    // 시간 · 도구 · 고유 과정명 없이 일반화한 이름 + 넓은 업종만
    expect(group.textContent).not.toMatch(/\d{1,2}:\d{2}/);
    expect(within(group).getByRole('heading', { level: 3, name: 'AI 개발 실습 교육' })).toBeInTheDocument();
    expect(within(group).getByText('건설')).toBeInTheDocument();
    expect(document.getElementById('calendar-root')?.textContent ?? document.body.textContent).not.toMatch(/\d{1,2}:\d{2}/);
    expect(document.querySelectorAll('[data-day-group]')).toHaveLength(16);
  });

  it('출강 불가 날 — 빈 날과 다르게 비활성, 포커스하면 툴팁 문구, 목록에도 같은 문구(터치용)', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2027-01-27T01:00:00Z'));
    render(<CalendarView />);
    await screen.findByRole('heading', { level: 2, name: '2027년 1월' });
    const off = document.querySelector<HTMLButtonElement>('[data-day="2027-01-30"]')!;
    expect(off).toHaveAttribute('data-unavailable');
    expect(off).toHaveAttribute('aria-disabled', 'true');
    expect(off).toHaveAccessibleName('1월 30일 토요일, 해당 일에는 외부 일정으로 인해 출강이 불가합니다');
    // 그냥 빈 날은 표시가 없다
    const empty = document.querySelector<HTMLButtonElement>('[data-day="2027-01-27"]')!;
    expect(empty).not.toHaveAttribute('data-unavailable');
    expect(empty).toBeDisabled();
    // 툴팁(포커스로 연다 — hover 와 같은 트리거)
    fireEvent.focus(off);
    expect((await screen.findAllByText('해당 일에는 외부 일정으로 인해 출강이 불가합니다')).length).toBeGreaterThan(0);
    // 목록
    const row = document.getElementById('day-2027-01-30')!;
    expect(row).toHaveAttribute('data-unavailable');
    expect(row).toHaveTextContent('해당 일에는 외부 일정으로 인해 출강이 불가합니다');
    // 사유는 싣지 않는다 — 칸에는 날짜 + 상태 라벨, 목록에는 날짜 + 정해진 문장뿐
    expect(off.textContent).toBe('30출강 불가');
    expect(row.textContent).toBe('1월 30일 토요일해당 일에는 외부 일정으로 인해 출강이 불가합니다');
    // 월 요약에 불가 날 수
    expect(screen.getByText(/출강 불가 3일/)).toBeInTheDocument();
  });
});
