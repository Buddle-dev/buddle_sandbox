import 'fake-indexeddb/auto';

import { newDraft } from './draft';
import { createIdbStore } from './store';

describe('createIdbStore', () => {
  it('puts, lists newest first, gets and removes drafts', async () => {
    const store = createIdbStore(`test-${Math.random()}`);
    const a = { ...newDraft(new Date('2026-01-01'), 'a'), title: 'A', updatedAt: '2026-01-01T00:00:00.000Z' };
    const b = { ...newDraft(new Date('2026-01-02'), 'b'), title: 'B', updatedAt: '2026-01-02T00:00:00.000Z' };
    await store.put(a);
    await store.put(b);
    expect((await store.list()).map((d) => d.id)).toEqual(['b', 'a']);
    expect((await store.get('a'))?.title).toBe('A');
    await store.remove('a');
    expect(await store.get('a')).toBeNull();
    expect((await store.list()).map((d) => d.id)).toEqual(['b']);
  });
});
