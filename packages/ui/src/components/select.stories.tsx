import type { Meta, StoryObj } from '@storybook/react-vite';

import { Label } from './label';
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectSeparator, SelectTrigger, SelectValue } from './select';

const meta = {
  title: 'Components/Select',
  component: Select,
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Select>;

export default meta;
type Story = StoryObj<typeof meta>;

const Field = ({ id, ...props }: { id: string } & React.ComponentProps<typeof Select> & { invalid?: boolean }) => (
  <div className="flex w-64 flex-col gap-1.5">
    <Label htmlFor={id}>카테고리</Label>
    <Select {...props}>
      <SelectTrigger id={id} aria-invalid={props.invalid || undefined}>
        <SelectValue placeholder="카테고리 선택" />
      </SelectTrigger>
      <SelectContent>
        <SelectGroup>
          <SelectLabel>카테고리</SelectLabel>
          <SelectItem value="개발">개발</SelectItem>
          <SelectItem value="회고">회고</SelectItem>
          <SelectItem value="강의">강의</SelectItem>
        </SelectGroup>
        <SelectSeparator />
        <SelectItem value="none" disabled>
          비활성 항목
        </SelectItem>
      </SelectContent>
    </Select>
  </div>
);

/** SCREENS.md §C 에디터 속성 패널 — 카테고리 · 템플릿 */
export const Default: Story = { render: () => <Field id="s-default" /> };
export const WithValue: Story = { render: () => <Field id="s-value" defaultValue="회고" /> };
export const Open: Story = { render: () => <Field id="s-open" defaultOpen /> };
export const Disabled: Story = { render: () => <Field id="s-disabled" disabled defaultValue="개발" /> };
export const Invalid: Story = { render: () => <Field id="s-invalid" invalid /> };
