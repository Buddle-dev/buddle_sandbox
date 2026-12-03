/** 자동 저장 상태(STATES.md): 대기(입력 중) · 저장 중 · 저장됨 · 실패 */
export type SaveStatus = 'idle' | 'pending' | 'saving' | 'saved' | 'error';

const BACKOFF_MS = [1000, 2000, 4000];

/**
 * 800ms 디바운스 자동 저장. 실패하면 1 · 2 · 4초 뒤 다시 시도하고, 그래도 안 되면 error.
 * 다시 시도를 기다리는 중에 새 입력이 오면 예전 값 재시도는 버리고 새 값으로 처음부터.
 * 저장 대상(IndexedDB · 나중의 API)은 save 로 주입한다 — 화면 · 저장소와 무관한 순수 타이머 로직.
 */
export function createAutosaver<T>({
  save,
  delay = 800,
  onStatus = () => {},
}: {
  save: (value: T) => Promise<void>;
  delay?: number;
  onStatus?: (s: SaveStatus) => void;
}) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let latest: { value: T } | null = null;
  let generation = 0;
  let last: SaveStatus = 'idle';
  const emit = (s: SaveStatus) => {
    if (s !== last) onStatus((last = s));
  };

  const clear = () => {
    if (timer) clearTimeout(timer);
    timer = null;
  };

  const attempt = async (value: T, gen: number, tries: number): Promise<void> => {
    emit('saving');
    try {
      await save(value);
      if (gen === generation) {
        latest = null;
        emit('saved');
      }
    } catch {
      if (gen !== generation) return;
      const wait = BACKOFF_MS[tries];
      if (wait === undefined) {
        emit('error');
        return;
      }
      timer = setTimeout(() => void attempt(value, gen, tries + 1), wait);
    }
  };

  return {
    schedule(value: T) {
      clear();
      latest = { value };
      const gen = ++generation;
      emit('pending');
      timer = setTimeout(() => void attempt(value, gen, 0), delay);
    },
    /** 이탈 직전 · 게시 직전: 기다리지 않고 바로 저장 */
    async flush() {
      clear();
      if (!latest) return;
      await attempt(latest.value, ++generation, BACKOFF_MS.length);
    },
    pending: () => latest !== null,
    /** 저장하지 않고 버린다(지운 초안 등) — 이탈 경고도 풀린다 */
    cancel() {
      clear();
      generation++;
      latest = null;
      emit('idle');
    },
  };
}
