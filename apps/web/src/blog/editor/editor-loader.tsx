'use client';

import dynamic from 'next/dynamic';

import { Skeleton } from '@sandbox/ui/components/skeleton';

/**
 * 에디터 번들(Tiptap · ProseMirror · lowlight)은 /write 에서만, 브라우저에서만 받는다 — 블로그 읽기 번들에 섞이지 않는다.
 */
const EditorApp = dynamic(() => import('./editor-app').then((m) => m.EditorApp), {
  ssr: false,
  loading: () => (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4 px-4 pt-16" aria-busy="true" aria-label="에디터 불러오는 중">
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-5 w-full" />
      <Skeleton className="h-5 w-5/6" />
    </div>
  ),
});

export function EditorLoader({ id }: { id?: string }) {
  return <EditorApp initialId={id} />;
}
