import { createAutosaver, type SaveStatus } from './autosave';

describe('createAutosaver', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('cancel drops the pending value — nothing is saved and nothing is pending', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const a = createAutosaver({ save });
    a.schedule('a');
    a.cancel();
    expect(a.pending()).toBe(false);
    await a.flush();
    await vi.advanceTimersByTimeAsync(2000);
    expect(save).not.toHaveBeenCalled();
  });

  it('debounces: only the last value within 800ms is saved', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const statuses: SaveStatus[] = [];
    const a = createAutosaver({ save, onStatus: (s) => statuses.push(s) });
    a.schedule('a');
    await vi.advanceTimersByTimeAsync(500);
    a.schedule('ab');
    await vi.advanceTimersByTimeAsync(799);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith('ab');
    expect(statuses).toEqual(['pending', 'saving', 'saved']);
  });

  it('retries with backoff (1s, 2s, 4s) and then reports error', async () => {
    const save = vi.fn().mockRejectedValue(new Error('offline'));
    const statuses: SaveStatus[] = [];
    const a = createAutosaver({ save, onStatus: (s) => statuses.push(s) });
    a.schedule('x');
    await vi.advanceTimersByTimeAsync(800);
    await vi.advanceTimersByTimeAsync(1000 + 2000 + 4000);
    expect(save).toHaveBeenCalledTimes(4);
    expect(statuses.at(-1)).toBe('error');
  });

  it('a new edit during backoff cancels the pending retry and saves the newest value', async () => {
    const save = vi.fn().mockRejectedValueOnce(new Error('x')).mockResolvedValue(undefined);
    const a = createAutosaver({ save });
    a.schedule('v1');
    await vi.advanceTimersByTimeAsync(800);
    a.schedule('v2');
    await vi.advanceTimersByTimeAsync(800);
    await vi.advanceTimersByTimeAsync(5000);
    expect(save.mock.calls.map((c) => c[0])).toEqual(['v1', 'v2']);
  });

  it('flush saves immediately and reports whether anything was pending', async () => {
    const save = vi.fn().mockResolvedValue(undefined);
    const a = createAutosaver({ save });
    expect(a.pending()).toBe(false);
    a.schedule('now');
    expect(a.pending()).toBe(true);
    await a.flush();
    expect(save).toHaveBeenCalledWith('now');
    expect(a.pending()).toBe(false);
  });
});
