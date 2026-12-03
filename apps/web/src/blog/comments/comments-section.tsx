'use client';

import * as React from 'react';
import { charLength, CommentCreate, COMMENT_MAX, type Comment, type CommentCreateInput, threadComments } from '@sandbox/schema';

import { Avatar, AvatarFallback } from '@sandbox/ui/components/avatar';
import { Badge } from '@sandbox/ui/components/badge';
import { Button } from '@sandbox/ui/components/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@sandbox/ui/components/dialog';
import { EmptyState } from '@sandbox/ui/components/empty-state';
import { Input } from '@sandbox/ui/components/input';
import { Label } from '@sandbox/ui/components/label';
import { Skeleton } from '@sandbox/ui/components/skeleton';
import { Textarea } from '@sandbox/ui/components/textarea';
import { cn } from '@sandbox/ui/lib/utils';

import { formatDate } from '../format';
import { commentsApi, errorMessage } from './api';

/**
 * 글 아래 익명 댓글(SCREENS.md §B 댓글 섹션 · STATES.md 4g).
 * - enabled=false(서버에 Supabase env 없음) → 「댓글은 곧 열려요」, API 를 부르지 않는다.
 * - 작성: 닉네임(선택) · 비밀번호(필수) → 낙관적 추가(.55) → 성공 시 확정, 실패 시 항목 아래 「다시 시도」.
 * - 수정 · 삭제: 비밀번호 Dialog. 남은 시도 n/5, 잠금 안내.
 */

type Local = Comment & { pending?: boolean; failed?: string; input?: CommentCreateInput };

const nf = new Intl.NumberFormat('en-US');
const nameOf = (c: Pick<Comment, 'nickname' | 'isDeleted'>) => (c.isDeleted ? '삭제됨' : c.nickname || '익명');

export function CommentsSection({ slug, enabled }: { slug: string; enabled: boolean }) {
  const [items, setItems] = React.useState<Local[] | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [replyTo, setReplyTo] = React.useState<string | null>(null);
  const [action, setAction] = React.useState<{ kind: 'edit' | 'delete'; comment: Comment } | null>(null);

  const apply = React.useCallback((r: Awaited<ReturnType<typeof commentsApi.list>>) => {
    if (r.ok) setItems(r.data.comments);
    else setLoadError(errorMessage(r.error));
  }, []);

  const load = async () => {
    setLoadError(null);
    apply(await commentsApi.list(slug));
  };

  React.useEffect(() => {
    if (!enabled) return;
    let stale = false;
    void commentsApi.list(slug).then((r) => !stale && apply(r));
    return () => {
      stale = true;
    };
  }, [enabled, slug, apply]);

  const send = async (tempId: string, input: CommentCreateInput) => {
    setItems((list) => (list ?? []).map((c) => (c.id === tempId ? { ...c, pending: true, failed: undefined } : c)));
    const r = await commentsApi.create(slug, input);
    setItems((list) =>
      (list ?? []).map((c) =>
        c.id !== tempId ? c : r.ok && 'id' in r.data ? r.data : r.ok ? { ...c, pending: false } : { ...c, pending: false, failed: errorMessage(r.error) },
      ),
    );
    return r.ok;
  };

  const submit = async (input: CommentCreateInput) => {
    const now = new Date().toISOString();
    const tempId = `temp-${now}-${Math.random().toString(36).slice(2)}`;
    const optimistic: Local = {
      id: tempId,
      parentId: input.parentId ?? null,
      nickname: input.nickname?.trim() || null,
      body: input.body.trim(),
      isDeleted: false,
      isAuthor: false,
      createdAt: now,
      updatedAt: now,
      pending: true,
      input,
    };
    setItems((list) => [...(list ?? []), optimistic]);
    setReplyTo(null);
    await send(tempId, input);
  };

  const count = (items ?? []).filter((c) => !c.isDeleted && !c.pending && !c.failed && !c.id.startsWith('temp-')).length;

  return (
    <section aria-labelledby="comments-heading" className="mt-10 flex flex-col gap-6 border-t border-border-default pt-10">
      <h3 id="comments-heading" className="text-h3 text-fg-default">
        {enabled && items ? `댓글 ${nf.format(count)}` : '댓글'}
      </h3>

      {!enabled ? (
        <EmptyState
          placeholder={false}
          title="댓글은 곧 열려요"
          description="지금은 글만 읽을 수 있어요. 하고 싶은 말이 있다면 소개 페이지의 이메일로 보내 주세요."
          className="rounded-lg border border-border-default py-8"
        />
      ) : (
        <>
          <CommentForm onSubmit={submit} />
          {loadError ? (
            <div role="alert" className="flex items-center justify-between gap-3 rounded-md border border-danger-default bg-bg-subtle px-4 py-3 text-body-sm text-fg-default">
              {loadError}
              <Button size="sm" variant="secondary" onClick={() => void load()}>
                다시 불러오기
              </Button>
            </div>
          ) : !items ? (
            <div aria-label="댓글 불러오는 중" className="flex flex-col gap-4">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-4/5" />
            </div>
          ) : items.length === 0 ? (
            <p className="text-body-sm text-fg-muted">첫 댓글을 남겨 주세요.</p>
          ) : (
            <ol aria-label="댓글 목록" className="flex flex-col gap-6">
              {threadComments(items).map((t) => (
                <li key={t.id} className="list-none">
                  <CommentItem
                    comment={items.find((c) => c.id === t.id) ?? t}
                    onReply={t.isDeleted ? undefined : () => setReplyTo(replyTo === t.id ? null : t.id)}
                    onAction={(kind) => setAction({ kind, comment: t })}
                    onRetry={(c) => c.input && void send(c.id, c.input)}
                  />
                  {(t.replies.length > 0 || replyTo === t.id) && (
                    <ol aria-label="답글" className="mt-4 flex flex-col gap-4 pl-11">
                      {t.replies.map((r) => (
                        <li key={r.id} className="list-none">
                          <CommentItem
                            comment={items.find((c) => c.id === r.id) ?? r}
                            onAction={(kind) => setAction({ kind, comment: r })}
                            onRetry={(c) => c.input && void send(c.id, c.input)}
                          />
                        </li>
                      ))}
                      {replyTo === t.id && (
                        <li className="list-none">
                          <CommentForm parentId={t.id} onSubmit={submit} onCancel={() => setReplyTo(null)} />
                        </li>
                      )}
                    </ol>
                  )}
                </li>
              ))}
            </ol>
          )}
        </>
      )}

      {action && (
        <PasswordDialog
          kind={action.kind}
          comment={action.comment}
          onClose={() => setAction(null)}
          onDone={(next) => {
            setItems((list) => {
              if (!list) return list;
              if (next === 'removed') {
                const target = list.find((c) => c.id === action.comment.id);
                const rest = list.filter((c) => c.id !== action.comment.id);
                // 마지막 답글을 지우면 자리만 남은 부모도 서버가 정리한다 — 화면도 같이
                return target?.parentId && !rest.some((c) => c.parentId === target.parentId)
                  ? rest.filter((c) => !(c.id === target.parentId && c.isDeleted))
                  : rest;
              }
              if (next === 'soft') return list.map((c) => (c.id === action.comment.id ? { ...c, isDeleted: true, body: null } : c));
              return list.map((c) => (c.id === next.id ? next : c));
            });
            setAction(null);
          }}
        />
      )}
    </section>
  );
}

function CommentItem({
  comment: c,
  onReply,
  onAction,
  onRetry,
}: {
  comment: Local;
  onReply?: () => void;
  onAction: (kind: 'edit' | 'delete') => void;
  onRetry: (c: Local) => void;
}) {
  const name = nameOf(c);
  const temp = c.id.startsWith('temp-');
  const edited = !c.isDeleted && c.updatedAt !== c.createdAt;
  return (
    <article aria-label={`${name}의 댓글`} aria-busy={c.pending ? true : undefined} className="flex gap-3">
      <Avatar className="size-8 shrink-0">
        <AvatarFallback className="text-caption">{c.isDeleted ? '–' : name.slice(0, 1)}</AvatarFallback>
      </Avatar>
      <div className={cn('flex min-w-0 flex-1 flex-col gap-1', c.pending && 'opacity-55')}>
        <p className="flex flex-wrap items-center gap-2">
          <span className="text-label text-fg-default">{name}</span>
          {c.isAuthor && <Badge>작성자</Badge>}
          <time dateTime={c.createdAt} className="text-caption text-fg-muted">
            {formatDate(c.createdAt)}
            {edited && ' · 수정됨'}
          </time>
        </p>
        {c.isDeleted ? (
          <p className="text-body italic text-fg-muted">삭제된 댓글이에요.</p>
        ) : (
          <p data-selectable className="text-body break-words whitespace-pre-wrap text-fg-body">
            {c.body}
          </p>
        )}
        {c.failed ? (
          <div role="alert" className="mt-1 flex flex-wrap items-center gap-2 rounded-md border border-danger-default bg-bg-subtle px-3 py-2 text-caption text-fg-default">
            <span>등록되지 않았어요 · {c.failed}</span>
            <Button size="sm" variant="secondary" onClick={() => onRetry(c)}>
              다시 시도
            </Button>
          </div>
        ) : (
          !temp &&
          !c.isDeleted && (
            <div className="flex gap-1 text-caption">
              {onReply && (
                <Button size="sm" variant="ghost" onClick={onReply}>
                  답글
                </Button>
              )}
              <Button size="sm" variant="ghost" onClick={() => onAction('edit')}>
                수정
              </Button>
              <Button size="sm" variant="ghost" onClick={() => onAction('delete')}>
                삭제
              </Button>
            </div>
          )
        )}
      </div>
    </article>
  );
}

function CommentForm({
  parentId,
  onSubmit,
  onCancel,
}: {
  parentId?: string;
  onSubmit: (input: CommentCreateInput) => Promise<void>;
  onCancel?: () => void;
}) {
  const id = React.useId();
  const [nickname, setNickname] = React.useState('');
  const [password, setPassword] = React.useState('');
  const [body, setBody] = React.useState('');
  const [website, setWebsite] = React.useState('');
  const [errors, setErrors] = React.useState<{ body?: string; password?: string; nickname?: string }>({});

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const input: CommentCreateInput = { nickname, password, body, parentId: parentId ?? null, website };
    const parsed = CommentCreate.safeParse(input);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof typeof errors;
        next[key] ??= issue.message;
      }
      setErrors(next);
      return;
    }
    setErrors({});
    setBody('');
    void onSubmit(input);
  };

  return (
    <form
      noValidate
      onSubmit={submit}
      aria-label={parentId ? '답글 쓰기' : '댓글 쓰기'}
      className="flex flex-col gap-3 rounded-lg border border-border-default bg-bg-subtle p-4"
    >
      <div className="flex flex-wrap items-start gap-2">
        <div className="flex w-36 flex-col gap-1">
          <Label htmlFor={`${id}-nick`} className="sr-only">
            닉네임
          </Label>
          <Input id={`${id}-nick`} placeholder="닉네임(선택)" maxLength={20} value={nickname} onChange={(e) => setNickname(e.target.value)} error={errors.nickname} />
        </div>
        <div className="flex w-36 flex-col gap-1">
          <Label htmlFor={`${id}-pw`} className="sr-only">
            비밀번호
          </Label>
          <Input
            id={`${id}-pw`}
            type="password"
            autoComplete="new-password"
            placeholder="비밀번호"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            error={errors.password}
          />
        </div>
        <Badge variant="outline" className="mt-3">
          익명
        </Badge>
      </div>
      {/* honeypot — 사람에게는 보이지 않고 탭으로도 닿지 않는다 */}
      <input
        aria-hidden="true"
        tabIndex={-1}
        autoComplete="off"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        className="sr-only"
      />
      <Textarea
        aria-label={parentId ? '답글' : '댓글'}
        placeholder={parentId ? '답글을 남겨 주세요' : '글에 대한 생각을 남겨 주세요'}
        className="min-h-21"
       
        value={body}
        onChange={(e) => setBody(e.target.value)}
        error={errors.body}
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-caption text-fg-muted">
          <span className="font-mono tabular-nums">
            {nf.format(charLength(body))} / {nf.format(COMMENT_MAX)}
          </span>{' '}
          · 비밀번호는 수정 · 삭제할 때 필요해요.
        </p>
        <div className="flex gap-2">
          {onCancel && (
            <Button type="button" variant="secondary" size="sm" onClick={onCancel}>
              취소
            </Button>
          )}
          <Button type="submit" size={parentId ? 'sm' : 'md'}>
            {parentId ? '답글 남기기' : '댓글 남기기'}
          </Button>
        </div>
      </div>
    </form>
  );
}

function PasswordDialog({
  kind,
  comment,
  onClose,
  onDone,
}: {
  kind: 'edit' | 'delete';
  comment: Comment;
  onClose: () => void;
  onDone: (next: Comment | 'removed' | 'soft') => void;
}) {
  const id = React.useId();
  const [password, setPassword] = React.useState('');
  const [body, setBody] = React.useState(comment.body ?? '');
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password) return setError('비밀번호를 입력해 주세요.');
    setBusy(true);
    if (kind === 'delete') {
      const r = await commentsApi.remove(comment.id, password);
      setBusy(false);
      if (r.ok) return onDone(r.data.soft ? 'soft' : 'removed');
      return setError(errorMessage(r.error));
    }
    const r = await commentsApi.edit(comment.id, password, body);
    setBusy(false);
    if (r.ok) return onDone(r.data);
    setError(errorMessage(r.error));
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={confirm} noValidate className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>{kind === 'delete' ? '댓글을 지울까요?' : '댓글 수정'}</DialogTitle>
            <DialogDescription>
              {kind === 'delete' ? '남길 때 정한 비밀번호를 입력해 주세요. 지운 댓글은 되돌릴 수 없어요.' : '남길 때 정한 비밀번호가 필요해요.'}
            </DialogDescription>
          </DialogHeader>
          {kind === 'edit' && (
            <Textarea aria-label="고칠 내용" className="min-h-21" value={body} onChange={(e) => setBody(e.target.value)} />
          )}
          <div className="flex flex-col gap-1.5">
            <Label htmlFor={`${id}-pw`}>비밀번호</Label>
            <Input id={`${id}-pw`} type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
          {error && (
            <p role="alert" className="text-caption text-danger-default">
              {error}
            </p>
          )}
          <DialogFooter>
            <Button type="button" variant="secondary" onClick={onClose}>
              취소
            </Button>
            <Button type="submit" variant={kind === 'delete' ? 'danger' : 'primary'} disabled={busy}>
              {kind === 'delete' ? '삭제하기' : '수정하기'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
