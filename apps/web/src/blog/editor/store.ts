import { createStore, del, get, set, values } from 'idb-keyval';

import type { Draft } from './draft';

/**
 * 초안 저장소 — 화면은 이 인터페이스만 본다.
 * 지금: 브라우저 IndexedDB(이 기기에만 남는다). 나중: Supabase posts(PATCH /api/posts/[id], updated_at 낙관적 잠금)로 구현체 교체.
 */
export interface EditorStore {
  /** 최근 수정순 */
  list(): Promise<Draft[]>;
  get(id: string): Promise<Draft | null>;
  put(draft: Draft): Promise<void>;
  remove(id: string): Promise<void>;
}

export function createIdbStore(dbName = 'bs-blog-editor'): EditorStore {
  const store = createStore(dbName, 'drafts');
  return {
    async list() {
      const all = await values<Draft>(store);
      return all.sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0));
    },
    async get(id) {
      return (await get<Draft>(id, store)) ?? null;
    },
    async put(draft) {
      await set(draft.id, draft, store);
    },
    async remove(id) {
      await del(id, store);
    },
  };
}
