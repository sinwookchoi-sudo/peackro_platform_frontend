import { useCallback, useEffect, useRef, useState } from 'react';
import { dealApi, type NewDeal } from './dealApi';
import { STAGES, type Deal } from './deals';

/** 서버의 딜 목록과 변경 동작. 변경 함수는 성공 여부를 돌려준다. */
export function useDeals(onToast: (msg: string, undoable?: boolean) => void) {
  /** 첫 로드 전에는 null */
  const [deals, setDeals] = useState<Deal[] | null>(null);
  const [canUndo, setCanUndo] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // 요청을 순서대로 보내서, 늦게 온 응답이 최신 상태를 덮어쓰지 않게 한다.
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const enqueue = useCallback(<T,>(fn: () => Promise<T>): Promise<T> => {
    const result = queue.current.then(fn);
    queue.current = result.catch(() => undefined);
    return result;
  }, []);

  const fetchAll = useCallback(async () => {
    const [list, history] = await Promise.all([dealApi.list(), dealApi.history()]);
    setDeals(list);
    setCanUndo(history.canUndo);
    setError(null);
  }, []);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      await enqueue(fetchAll);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [enqueue, fetchAll]);

  useEffect(() => {
    reload();
  }, [reload]);

  const mutate = useCallback(
    async (fn: () => Promise<void>) => {
      try {
        await enqueue(fn);
        return true;
      } catch (e) {
        onToast((e as Error).message, false);
        // 다른 사람이 먼저 지운 딜처럼 화면이 오래된 경우를 바로잡는다.
        enqueue(fetchAll).catch(() => undefined);
        return false;
      }
    },
    [enqueue, fetchAll, onToast],
  );

  /** 서버가 돌려준 딜을 목록에 반영한다. */
  const upsert = useCallback((d: Deal) => {
    setDeals((cur) => {
      const list = cur ?? [];
      return list.some((x) => x.id === d.id) ? list.map((x) => (x.id === d.id ? d : x)) : [...list, d];
    });
    setCanUndo(true);
  }, []);

  const move = useCallback(
    (id: string, st: number) =>
      mutate(async () => {
        const d = await dealApi.move(id, st);
        upsert(d);
        onToast(`${d.co} → ${STAGES[d.st].k}`);
      }),
    [mutate, onToast, upsert],
  );

  const addNote = useCallback(
    (id: string, t: string) => mutate(async () => upsert(await dealApi.addNote(id, t))),
    [mutate, upsert],
  );

  const markContacted = useCallback(
    (id: string) =>
      mutate(async () => {
        const d = await dealApi.markContacted(id);
        upsert(d);
        onToast(`${d.co} 재연락 완료로 기록했습니다`);
      }),
    [mutate, onToast, upsert],
  );

  const remove = useCallback(
    (d: Deal) =>
      mutate(async () => {
        await dealApi.remove(d.id);
        setDeals((cur) => cur && cur.filter((x) => x.id !== d.id));
        setCanUndo(true);
        onToast(`${d.co} 삭제됨`);
      }),
    [mutate, onToast],
  );

  /** 서버(DART 추천 등)에서 이미 만들어진 딜을 화면에 반영한다. */
  const added = useCallback(
    (d: Deal) => {
      upsert(d);
      onToast(`${d.co} 추가됨`);
    },
    [onToast, upsert],
  );

  const add = useCallback((input: NewDeal) => mutate(async () => added(await dealApi.add(input))), [added, mutate]);

  const undo = useCallback(
    () =>
      mutate(async () => {
        const r = await dealApi.undo();
        setDeals(r.deals);
        setCanUndo(r.canUndo);
        onToast(`되돌림: ${r.label}`, false);
      }),
    [mutate, onToast],
  );

  return { deals, canUndo, loading, error, reload, move, addNote, remove, add, added, markContacted, undo };
}
