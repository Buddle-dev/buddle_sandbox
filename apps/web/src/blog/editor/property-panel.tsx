'use client';

import * as React from 'react';
import { Copy, Download, X } from 'lucide-react';

import { Badge } from '@sandbox/ui/components/badge';
import { Button } from '@sandbox/ui/components/button';
import { Input } from '@sandbox/ui/components/input';
import { Label } from '@sandbox/ui/components/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@sandbox/ui/components/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@sandbox/ui/components/tabs';
import { toast } from '@sandbox/ui/components/toast';
import { cn } from '@sandbox/ui/lib/utils';

import { formatDate } from '../format';
import { CATEGORIES, type Category } from '../types';
import { DRAFT_STATUSES, type Draft, slugFromTitle, toMarkdownFile, wordCount } from './draft';
import { TEMPLATES, type TemplateId } from './templates';

export interface Heading {
  level: number;
  text: string;
  pos: number;
}

interface Props {
  draft: Draft;
  /** 사용자가 슬러그를 직접 고쳤는지 — 아니면 제목을 따라간다 */
  slugTouched: boolean;
  headings: Heading[];
  blockCount: number;
  onChange: (patch: Partial<Draft>, opts?: { slugTouched?: boolean }) => void;
  onApplyTemplate: (id: TemplateId) => void;
  onJump: (pos: number) => void;
  className?: string;
}

/**
 * 오른쪽 속성 패널(SCREENS.md §C 1c, bg/subtle) — 탭: 속성 · 목차 · md 소스.
 * md 소스는 읽기 전용 미러(frontmatter 포함) + 복사 · .md 내보내기. 내보낸 파일은 content/posts 에 그대로 넣으면 블로그에 뜬다.
 */
export function PropertyPanel({ draft, slugTouched, headings, blockCount, onChange, onApplyTemplate, onJump, className }: Props) {
  const [tagInput, setTagInput] = React.useState('');
  const file = toMarkdownFile(draft);
  const slug = slugTouched ? draft.slug : slugFromTitle(draft.title);

  const addTag = () => {
    const t = tagInput.trim().replace(/^#/, '');
    if (t && !draft.tags.includes(t)) onChange({ tags: [...draft.tags, t] });
    setTagInput('');
  };

  const copy = async () => {
    await navigator.clipboard.writeText(file);
    toast('마크다운을 복사했어요.');
  };

  const download = () => {
    const url = URL.createObjectURL(new Blob([file], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'untitled'}.md`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <aside aria-label="글 속성" className={cn('flex min-h-0 flex-col gap-4 bg-bg-subtle p-4', className)}>
      <Tabs defaultValue="props" className="min-h-0 flex-1">
        <TabsList variant="underline" className="w-full">
          <TabsTrigger value="props">속성</TabsTrigger>
          <TabsTrigger value="toc">목차</TabsTrigger>
          <TabsTrigger value="md">md 소스</TabsTrigger>
        </TabsList>

        <TabsContent value="props" className="flex flex-col gap-5">
          <fieldset className="flex flex-col gap-1.5">
            <legend className="mb-1.5 text-label text-fg-default">상태</legend>
            <div role="radiogroup" aria-label="상태" className="grid grid-cols-3 gap-1 rounded-md bg-bg-muted p-1">
              {DRAFT_STATUSES.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="radio"
                  aria-checked={draft.status === s.value}
                  onClick={() => onChange({ status: s.value })}
                  className={cn(
                    'focus-ring h-8 rounded-sm text-label transition-colors duration-[var(--bs-motion-control)] ease-bs',
                    draft.status === s.value ? 'bg-bg-default text-fg-default shadow-sm' : 'text-fg-muted hover-fine:text-fg-default',
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="post-category">카테고리</Label>
            <Select value={draft.category} onValueChange={(v) => onChange({ category: v as Category })}>
              <SelectTrigger id="post-category">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {CATEGORIES.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="post-tags">태그</Label>
            {draft.tags.length > 0 && (
              <ul aria-label="붙인 태그" className="flex flex-wrap gap-1.5">
                {draft.tags.map((t) => (
                  <li key={t} className="list-none">
                    <Badge variant="outline" className="pr-1">
                      {t}
                      <button
                        type="button"
                        aria-label={`${t} 태그 빼기`}
                        onClick={() => onChange({ tags: draft.tags.filter((x) => x !== t) })}
                        className="focus-ring rounded-sm text-fg-muted hover-fine:text-fg-default"
                      >
                        <X aria-hidden="true" className="size-3" />
                      </button>
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
            <Input
              id="post-tags"
              placeholder="입력 후 Enter"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  addTag();
                }
              }}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="post-slug">슬러그</Label>
            <Input
              id="post-slug"
              className="font-mono"
              value={slug}
              placeholder="제목에서 만들어져요"
              onChange={(e) => onChange({ slug: e.target.value }, { slugTouched: true })}
              onBlur={(e) => {
                const next = slugFromTitle(e.target.value) || slugFromTitle(draft.title);
                const touched = !!e.target.value.trim();
                // 바뀐 게 없으면 저장도 하지 않는다(포커스만 옮겨도 updatedAt 이 바뀌던 문제)
                if (next !== draft.slug || touched !== slugTouched) onChange({ slug: next }, { slugTouched: touched });
              }}
            />
            <p className="text-caption text-fg-muted">/blog/{slug || '…'}</p>
          </div>

          <div className="flex flex-col gap-1.5">
            <Label htmlFor="post-template">템플릿</Label>
            <Select value="" onValueChange={(v) => onApplyTemplate(v as TemplateId)}>
              <SelectTrigger id="post-template">
                <SelectValue placeholder="템플릿 넣기" />
              </SelectTrigger>
              <SelectContent>
                {TEMPLATES.map((t) => (
                  <SelectItem key={t.id} value={t.id}>
                    {t.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <p className="font-mono text-caption tabular-nums text-fg-muted">
            단어 {wordCount(draft.body)} · 블록 {blockCount} · 마지막 수정 {formatDate(draft.updatedAt)}
          </p>
        </TabsContent>

        <TabsContent value="toc">
          {headings.length === 0 ? (
            <p className="text-body-sm text-fg-muted">제목 블록을 넣으면 여기에 목차가 생겨요.</p>
          ) : (
            <ol className="flex flex-col gap-1">
              {headings.map((h) => (
                <li key={h.pos} className="list-none">
                  <button
                    type="button"
                    onClick={() => onJump(h.pos)}
                    className={cn(
                      'focus-ring w-full truncate rounded-sm py-1 text-left text-body-sm text-fg-body hover-fine:text-fg-default',
                      h.level === 3 && 'pl-4',
                      h.level === 4 && 'pl-8',
                    )}
                  >
                    {h.text || '(빈 제목)'}
                  </button>
                </li>
              ))}
            </ol>
          )}
        </TabsContent>

        <TabsContent value="md" className="flex min-h-0 flex-col gap-3">
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={copy}>
              <Copy aria-hidden="true" />
              복사
            </Button>
            <Button size="sm" variant="secondary" onClick={download}>
              <Download aria-hidden="true" />
              .md 내보내기
            </Button>
          </div>
          <MarkdownSource source={file} />
          <p className="text-caption text-fg-muted">읽기 전용이에요. 편집은 왼쪽 문서에서 하면 바로 반영돼요.</p>
        </TabsContent>
      </Tabs>
    </aside>
  );
}

/** md 소스 미러 — 제목 줄은 accent/tertiary, 구분선 · frontmatter 경계는 accent/secondary (SCREENS.md §C) */
export function MarkdownSource({ source, className }: { source: string; className?: string }) {
  return (
    <pre
      data-selectable
      aria-label="마크다운 소스"
      className={cn(
        'min-h-0 flex-1 overflow-auto rounded-md border border-border-default bg-bg-default p-3 font-mono text-caption leading-relaxed whitespace-pre-wrap text-fg-body',
        className,
      )}
    >
      {source.split('\n').map((line, i) => (
        <span
          key={i}
          className={cn('block', /^#{1,6}\s/.test(line) && 'text-accent-tertiary', /^(---|\*\*\*)\s*$/.test(line) && 'text-accent-secondary')}
        >
          {line || ' '}
        </span>
      ))}
    </pre>
  );
}
