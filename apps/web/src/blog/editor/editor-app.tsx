'use client';

import * as React from 'react';
import { Extension } from '@tiptap/core';
import { EditorContent, useEditor, useEditorState } from '@tiptap/react';
import { FilePlus2, MoreHorizontal, PanelLeft, PanelRight, Trash2 } from 'lucide-react';

import { Button } from '@sandbox/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@sandbox/ui/components/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@sandbox/ui/components/dropdown-menu';
import { Sheet, SheetContent, SheetTitle } from '@sandbox/ui/components/sheet';
import { toast, toastUndo } from '@sandbox/ui/components/toast';
import { cn } from '@sandbox/ui/lib/utils';

import { formatDate } from '../format';
import { createAutosaver, type SaveStatus } from './autosave';
import { BlockHandle } from './block-handle';
import { blockAt, duplicateBlock } from './block-ops';
import { BubbleToolbar } from './bubble-toolbar';
import { type Draft, newDraft, publishProblems, slugFromTitle, toMarkdownFile } from './draft';
import { baseExtensions } from './extensions';
import { type Heading, MarkdownSource, PropertyPanel } from './property-panel';
import { SlashCommand } from './slash-command';
import { createIdbStore, type EditorStore } from './store';
import { TEMPLATES, type TemplateId } from './templates';

/** ⌘D — 커서가 있는 블록 복제(핸들 메뉴와 같은 동작) */
const BlockShortcuts = Extension.create({
  name: 'blockShortcuts',
  addKeyboardShortcuts() {
    return {
      'Mod-d': () => {
        const pos = blockAt(this.editor.state.doc, this.editor.state.selection.from);
        if (pos == null) return false;
        duplicateBlock(this.editor, pos);
        return true;
      },
    };
  },
});

const STATUS_TEXT: Record<SaveStatus, string> = {
  idle: '',
  pending: '입력 중…',
  saving: '저장 중…',
  saved: '저장됨',
  error: '저장 실패',
};

const writeUrl = (id: string) => window.history.replaceState(window.history.state, '', `/write/${id}`);

/**
 * 노션식 블록 에디터 — SCREENS.md §C (1a + 1c). /write 서버 컴포넌트가 접근을 확인한 뒤에만 그린다.
 * 지금 초안은 이 브라우저(IndexedDB)에만 저장한다. 서버 저장 · 게시 · 이미지 업로드는 백엔드(Supabase)를 붙일 때 store 만 바꾼다.
 */
export function EditorApp({ initialId, store: injected }: { initialId?: string; store?: EditorStore }) {
  const store = React.useMemo(() => injected ?? createIdbStore(), [injected]);
  const [drafts, setDrafts] = React.useState<Draft[]>([]);
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [slugTouched, setSlugTouched] = React.useState(false);
  const [status, setStatus] = React.useState<SaveStatus>('idle');
  const [view, setView] = React.useState<'edit' | 'md'>('edit');
  const [titleError, setTitleError] = React.useState<string | null>(null);
  const [publishOpen, setPublishOpen] = React.useState(false);
  const [leftOpen, setLeftOpen] = React.useState(false);
  const [rightOpen, setRightOpen] = React.useState(false);
  const draftRef = React.useRef<Draft | null>(null);
  const docRef = React.useRef<HTMLDivElement>(null);

  const refreshList = React.useCallback(async () => setDrafts(await store.list()), [store]);

  const saver = React.useMemo(
    () =>
      createAutosaver<Draft>({
        save: async (d) => {
          await store.put(d);
          await refreshList();
        },
        onStatus: setStatus,
      }),
    [store, refreshList],
  );

  /** 초안 변경의 단일 입구 — 화면 상태 · ref · 자동 저장을 같이 갱신한다 */
  const patch = React.useCallback(
    (p: Partial<Draft>) => {
      const cur = draftRef.current;
      if (!cur) return;
      const next = { ...cur, ...p, updatedAt: new Date().toISOString() };
      draftRef.current = next;
      setDraft(next);
      saver.schedule(next);
    },
    [saver],
  );

  const editor = useEditor({
    extensions: [...baseExtensions(), SlashCommand, BlockShortcuts],
    immediatelyRender: false,
    editorProps: { attributes: { class: 'blog-prose blog-editor', 'aria-label': '본문' } },
    onUpdate: ({ editor: e }) => patch({ body: e.getMarkdown() }),
  });

  const meta = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return { headings: [] as Heading[], blocks: 0 };
      const headings: Heading[] = [];
      e.state.doc.forEach((node, pos) => {
        if (node.type.name === 'heading') headings.push({ level: node.attrs.level as number, text: node.textContent, pos });
      });
      return { headings, blocks: e.state.doc.childCount };
    },
  });

  const open = React.useCallback(
    async (d: Draft) => {
      await saver.flush();
      draftRef.current = d;
      setDraft(d);
      setSlugTouched(!!d.slug && d.slug !== slugFromTitle(d.title));
      setTitleError(null);
      editor?.commands.setContent(d.body, { contentType: 'markdown', emitUpdate: false });
      writeUrl(d.id);
      setLeftOpen(false);
    },
    [editor, saver],
  );

  const create = React.useCallback(async () => {
    const d = newDraft();
    await store.put(d);
    await refreshList();
    await open(d);
    document.getElementById('post-title')?.focus();
  }, [store, refreshList, open]);

  // 처음: 주소의 초안을 열고, 없으면 비어 있는 최근 초안을 다시 쓰고, 그것도 없으면 새 초안
  // (/write 에 들어올 때마다 빈 초안이 쌓이지 않게)
  React.useEffect(() => {
    if (!editor) return;
    let cancelled = false;
    void (async () => {
      const all = await store.list();
      const found =
        (initialId ? all.find((d) => d.id === initialId) : undefined) ??
        all.filter((d) => !d.title.trim() && !d.body.trim()).sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
      if (cancelled) return;
      await refreshList();
      if (found) await open(found);
      else await create();
    })();
    return () => {
      cancelled = true;
    };
    // 에디터가 준비된 뒤 한 번만
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  // 저장 안 된 변경이 있으면 이탈 경고(STATES.md)
  React.useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (saver.pending()) e.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [saver]);

  const onTitle = (title: string) => {
    setTitleError(null);
    patch(slugTouched ? { title } : { title, slug: slugFromTitle(title) });
  };

  const applyTemplate = (id: TemplateId) => {
    if (!editor) return;
    const t = TEMPLATES.find((x) => x.id === id)!;
    if (editor.isEmpty) editor.commands.setContent(t.markdown, { contentType: 'markdown' });
    else editor.chain().focus('end').insertContent(`\n\n${t.markdown}`, { contentType: 'markdown' }).run();
  };

  const remove = async (d: Draft) => {
    const current = draftRef.current?.id === d.id;
    // 열려 있는 초안이면 대기 중인 자동 저장을 버린다 — 안 그러면 open() 의 flush 가 지운 글을 되살린다
    if (current) saver.cancel();
    await store.remove(d.id);
    await refreshList();
    toastUndo(`「${d.title || '제목 없음'}」 초안을 지웠어요.`, () => {
      void store.put(d).then(refreshList);
    });
    if (current) {
      const rest = (await store.list())[0];
      if (rest) await open(rest);
      else await create();
    }
  };

  const tryPublish = () => {
    if (!draftRef.current) return;
    const problems = publishProblems(draftRef.current);
    if (problems.length) {
      const t = problems.find((p) => p.field === 'title');
      if (t) {
        setTitleError(t.message);
        document.getElementById('post-title')?.focus();
      }
      toast(problems.map((p) => p.message).join(' '));
      return;
    }
    setPublishOpen(true);
  };

  const confirmPublish = async () => {
    patch({ status: 'published' });
    await saver.flush();
    const d = draftRef.current!;
    const url = URL.createObjectURL(new Blob([toMarkdownFile(d)], { type: 'text/markdown;charset=utf-8' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${d.slug || slugFromTitle(d.title) || 'untitled'}.md`;
    a.click();
    // 바로 해제하면 일부 브라우저가 내려받기를 취소한다
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setPublishOpen(false);
    toast('게시 상태로 저장하고 .md 파일을 내려받았어요.');
  };

  const sidebar = (
    <nav aria-label="초안 목록" className="flex min-h-0 flex-col gap-3">
      <Button variant="secondary" size="sm" onClick={() => void create()} className="justify-start">
        <FilePlus2 aria-hidden="true" />새 글
      </Button>
      <ul className="flex min-h-0 flex-col gap-0.5 overflow-y-auto">
        {drafts.map((d) => (
          <li key={d.id} className="group/item flex list-none items-center">
            <button
              type="button"
              aria-current={d.id === draft?.id ? 'page' : undefined}
              onClick={() => void open(d)}
              className={cn(
                'focus-ring flex min-w-0 flex-1 flex-col items-start rounded-sm px-2 py-1.5 text-left',
                'transition-colors duration-[var(--bs-motion-control)] ease-bs',
                d.id === draft?.id ? 'bg-accent-subtle-bg' : 'hover-fine:bg-bg-muted',
              )}
            >
              <span className="w-full truncate text-body-sm text-fg-default">{d.title || '제목 없음'}</span>
              <span className="font-mono text-caption text-fg-muted">
                {formatDate(d.updatedAt)} · {d.status === 'published' ? '게시' : d.status === 'review' ? '검토 중' : '초안'}
              </span>
            </button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="icon" aria-label={`${d.title || '제목 없음'} 메뉴`} className="size-8 shrink-0">
                  <MoreHorizontal aria-hidden="true" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem variant="danger" onSelect={() => void remove(d)}>
                  <Trash2 aria-hidden="true" />
                  삭제
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        ))}
      </ul>
      <p className="text-caption text-fg-muted">초안은 이 브라우저에만 저장돼요.</p>
    </nav>
  );

  const panel = draft && (
    <PropertyPanel
      draft={draft}
      slugTouched={slugTouched}
      headings={meta?.headings ?? []}
      blockCount={meta?.blocks ?? 0}
      onChange={(p, opts) => {
        if (opts?.slugTouched !== undefined) setSlugTouched(opts.slugTouched);
        patch(p);
      }}
      onApplyTemplate={applyTemplate}
      onJump={(pos) => {
        editor?.chain().focus().setTextSelection(pos + 1).scrollIntoView().run();
        setRightOpen(false);
      }}
      className="h-full"
    />
  );

  return (
    <div className="mx-auto grid w-full max-w-[1440px] gap-6 px-4 pt-6 pb-24 medium:px-8 expanded:grid-cols-[232px_minmax(0,1fr)_300px]">
      <div className="hidden expanded:sticky expanded:top-24 expanded:flex expanded:max-h-[calc(100dvh-8rem)] expanded:self-start">{sidebar}</div>

      <div className="flex min-w-0 flex-col gap-6">
        {/* 상단 바 */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-default pb-3">
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="icon" aria-label="초안 목록" className="expanded:hidden" onClick={() => setLeftOpen(true)}>
              <PanelLeft aria-hidden="true" />
            </Button>
            <p role="status" className={cn('font-mono text-caption', status === 'error' ? 'text-danger-default' : 'text-fg-muted')}>
              {STATUS_TEXT[status]}
              {status === 'error' && (
                <button type="button" className="focus-ring ml-2 rounded-sm text-fg-link underline" onClick={() => draftRef.current && saver.schedule(draftRef.current)}>
                  다시 시도
                </button>
              )}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div role="radiogroup" aria-label="보기" className="flex rounded-md bg-bg-muted p-0.5">
              {(['edit', 'md'] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={view === v}
                  onClick={() => setView(v)}
                  className={cn(
                    'focus-ring h-8 rounded-sm px-3 text-label transition-colors duration-[var(--bs-motion-control)] ease-bs',
                    view === v ? 'bg-bg-default text-fg-default shadow-sm' : 'text-fg-muted hover-fine:text-fg-default',
                  )}
                >
                  {v === 'edit' ? '편집' : 'md'}
                </button>
              ))}
            </div>
            <Button variant="ghost" size="icon" aria-label="글 속성" className="expanded:hidden" onClick={() => setRightOpen(true)}>
              <PanelRight aria-hidden="true" />
            </Button>
            <Button size="sm" onClick={tryPublish}>
              게시하기
            </Button>
          </div>
        </div>

        {/* 문서 — 왼쪽 여백 88 은 블록 핸들 자리(compact 에서는 줄인다) */}
        <div className={cn('mx-auto w-full max-w-[640px] pt-6 medium:pl-22 medium:max-w-[728px]', view !== 'edit' && 'hidden')}>
          <textarea
            id="post-title"
            rows={1}
            aria-label="제목"
            aria-invalid={titleError ? true : undefined}
            aria-describedby={titleError ? 'post-title-error' : undefined}
            placeholder="제목"
            value={draft?.title ?? ''}
            onChange={(e) => onTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
                e.preventDefault();
                editor?.commands.focus('start');
              }
            }}
            className="field-sizing-content w-full resize-none bg-transparent text-h1 text-fg-default outline-none placeholder:text-fg-subtle"
          />
          {titleError && (
            <p id="post-title-error" role="alert" className="text-caption text-danger-default">
              {titleError}
            </p>
          )}
          <div ref={docRef} className="relative mt-6">
            {editor && <BlockHandle editor={editor} container={docRef} />}
            {editor && <BubbleToolbar editor={editor} />}
            <EditorContent editor={editor} />
          </div>
        </div>
        {view === 'md' && draft && <MarkdownSource source={toMarkdownFile(draft)} className="min-h-[60dvh]" />}
      </div>

      <div className="hidden expanded:sticky expanded:top-24 expanded:block expanded:max-h-[calc(100dvh-8rem)] expanded:self-start expanded:overflow-y-auto expanded:rounded-lg">
        {panel}
      </div>

      {/* expanded 아래: 초안 목록 · 속성은 Sheet */}
      <Sheet open={leftOpen} onOpenChange={setLeftOpen}>
        <SheetContent side="bottom" className="max-h-[70dvh] p-4">
          <SheetTitle className="mb-3">초안</SheetTitle>
          {sidebar}
        </SheetContent>
      </Sheet>
      <Sheet open={rightOpen} onOpenChange={setRightOpen}>
        <SheetContent side="bottom" className="max-h-[85dvh] overflow-y-auto p-0">
          <SheetTitle className="sr-only">글 속성</SheetTitle>
          {panel}
        </SheetContent>
      </Sheet>

      <Dialog open={publishOpen} onOpenChange={setPublishOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>게시할까요?</DialogTitle>
            <DialogDescription>
              아직 서버가 연결되지 않아, 이 기기에 「게시」 상태로 저장하고 .md 파일을 내려받아요. 파일을 apps/web/content/posts 에 넣고 배포하면
              블로그에 올라가요.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="secondary" onClick={() => setPublishOpen(false)}>
              취소
            </Button>
            <Button onClick={() => void confirmPublish()}>게시하고 내려받기</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
