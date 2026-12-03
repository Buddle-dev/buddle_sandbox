import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from './select';
import { expectTokenOnly } from '../test-utils/class-rules';

const Tree = ({ onValueChange = () => {}, disabled = false, invalid = false }: { onValueChange?: (v: string) => void; disabled?: boolean; invalid?: boolean }) => (
  <Select onValueChange={onValueChange} disabled={disabled}>
    <SelectTrigger aria-label="카테고리" aria-invalid={invalid || undefined}>
      <SelectValue placeholder="카테고리 선택" />
    </SelectTrigger>
    <SelectContent>
      <SelectGroup>
        <SelectLabel>카테고리</SelectLabel>
        <SelectItem value="개발">개발</SelectItem>
        <SelectItem value="회고">회고</SelectItem>
        <SelectItem value="강의" disabled>
          강의
        </SelectItem>
      </SelectGroup>
    </SelectContent>
  </Select>
);

describe('Select — design.md §6.5', () => {
  it('trigger 는 Input 과 같은 표면(토큰만) + placeholder', () => {
    render(<Tree />);
    const trigger = screen.getByRole('combobox', { name: '카테고리' });
    expect(trigger).toHaveTextContent('카테고리 선택');
    expect(trigger.className).toContain('shadow-intaglio');
    expect(trigger.className).toContain('rounded-md');
    expectTokenOnly(trigger.className);
  });

  it('열면 glass solid 목록, 항목을 고르면 값이 바뀌고 닫힌다', async () => {
    const onValueChange = vi.fn();
    render(<Tree onValueChange={onValueChange} />);
    await userEvent.click(screen.getByRole('combobox', { name: '카테고리' }));
    const listbox = await screen.findByRole('listbox');
    expect(listbox.closest('[data-slot=select-content]')?.className).toContain('glass-solid');
    expectTokenOnly(listbox.closest('[data-slot=select-content]')!.className);
    expectTokenOnly(screen.getByRole('option', { name: '회고' }).className);
    await userEvent.click(screen.getByRole('option', { name: '회고' }));
    expect(onValueChange).toHaveBeenCalledWith('회고');
    expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    expect(screen.getByRole('combobox')).toHaveTextContent('회고');
  });

  it('비활성 항목은 고를 수 없다', async () => {
    render(<Tree />);
    await userEvent.click(screen.getByRole('combobox'));
    expect(await screen.findByRole('option', { name: '강의' })).toHaveAttribute('data-disabled');
  });

  it('disabled 면 열리지 않고, aria-invalid 면 danger 테두리 클래스가 붙는다', async () => {
    const { unmount } = render(<Tree disabled />);
    const trigger = screen.getByRole('combobox');
    expect(trigger).toBeDisabled();
    expect(trigger.className).toContain('disabled:opacity-50');
    unmount();
    render(<Tree invalid />);
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('combobox').className).toContain('aria-invalid:border-danger-default');
  });
});
