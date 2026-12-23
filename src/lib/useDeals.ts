import { useCallback, useEffect, useRef, useState } from 'react';
import { Deal, STAGES, WON_STAGE, dayStr, seedDeals } from './deals';

const KEY = 'deal-insights-v1';
const HISTORY_LIMIT = 30;

function load(): Deal[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(parsed)) return parsed;
  } catch {
    /* ignore */
  }
  return seedDeals();
}

export type NewDeal = Omit<Deal, 'id' | 'last' | 'hp' | 'memo' | 'log'>;

/** 딜 목록 상태 + localStorage 저장 + 되돌리기 기록 */
export function useDeals(onToast: (msg: string) => void) {
  const [deals, setDeals] = useState<Deal[]>(load);
  const [history, setHistory] = useState<{ deals: Deal[]; label: string }[]>([]);
  const dealsRef = useRef(deals);
  dealsRef.current = deals;
  const historyRef = useRef(history);
  historyRef.current = history;

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(deals));
    } catch {
      /* ignore */
    }
  }, [deals]);

  const commit = useCallback((label: string, next: Deal[]) => {
    setHistory((h) => [...h, { deals: dealsRef.current, label }].slice(-HISTORY_LIMIT));
    setDeals(next);
  }, []);

  const update = (id: string, fn: (d: Deal) => Deal) => dealsRef.current.map((d) => (d.id === id ? fn(d) : d));

  const move = useCallback(
    (id: string, st: number) => {
      const d = dealsRef.current.find((x) => x.id === id);
      if (!d || d.st === st) return;
      commit(
        `${d.co} 단계 변경`,
        update(id, (x) => ({
          ...x,
          st,
          last: 0,
          hp: st === WON_STAGE ? Math.max(x.hp, 90) : x.hp,
          log: [...x.log, { d: dayStr(0), t: `단계 변경: ${STAGES[st].k}` }],
        })),
      );
      onToast(`${d.co} → ${STAGES[st].k}`);
    },
    [commit, onToast],
  );

  const addNote = useCallback(
    (id: string, t: string) => {
      const d = dealsRef.current.find((x) => x.id === id);
      if (!d) return;
      commit(`${d.co} 메모`, update(id, (x) => ({ ...x, memo: t, last: 0, log: [...x.log, { d: dayStr(0), t }] })));
    },
    [commit],
  );

  const remove = useCallback(
    (id: string) => {
      const d = dealsRef.current.find((x) => x.id === id);
      if (!d) return;
      commit(`${d.co} 삭제`, dealsRef.current.filter((x) => x.id !== id));
      onToast(`${d.co} 삭제됨`);
    },
    [commit, onToast],
  );

  const add = useCallback(
    (input: NewDeal) => {
      const d: Deal = { ...input, id: 'd' + Date.now(), last: 0, hp: 60, memo: '', log: [{ d: dayStr(0), t: '리드 등록' }] };
      commit('리드 추가', [...dealsRef.current, d]);
      onToast(`${d.co} 추가됨`);
    },
    [commit, onToast],
  );

  const markContacted = useCallback(
    (id: string) => {
      const d = dealsRef.current.find((x) => x.id === id);
      if (!d) return;
      commit(`${d.co} 재연락`, update(id, (x) => ({ ...x, last: 0, log: [...x.log, { d: dayStr(0), t: '재연락 완료' }] })));
      onToast(`${d.co} 재연락 완료로 기록했습니다`);
    },
    [commit, onToast],
  );

  /** 서버(DART 추천 등)에서 만들어진 딜을 그대로 추가한다. */
  const importDeal = useCallback(
    (d: Deal, label: string) => {
      const deal: Deal = {
        id: d.id, co: d.co, ct: d.ct, ti: d.ti, ind: d.ind, v: d.v, st: d.st, ow: d.ow,
        last: d.last, hp: d.hp, memo: d.memo, log: d.log.map(({ d: day, t }) => ({ d: day, t })),
      };
      commit(label, [...dealsRef.current.filter((x) => x.id !== deal.id), deal]);
      onToast(`${deal.co} 추가됨`);
    },
    [commit, onToast],
  );

  /** 에이전트 협상 결과를 딜에 반영한다. 단계는 앞으로만 옮긴다. */
  const applyAgent = useCallback(
    (id: string, patch: { v?: number; st: number }, note: string) => {
      const d = dealsRef.current.find((x) => x.id === id);
      if (!d) return false;
      commit(
        `${d.co} 에이전트 결과 반영`,
        update(id, (x) => ({
          ...x,
          v: patch.v ?? x.v,
          st: Math.max(x.st, patch.st),
          last: 0,
          memo: note,
          log: [...x.log, { d: dayStr(0), t: note }],
        })),
      );
      onToast(`${d.co}에 에이전트 결과를 반영했습니다`);
      return true;
    },
    [commit, onToast],
  );

  const undo = useCallback(() => {
    const h = historyRef.current;
    const last = h[h.length - 1];
    if (!last) return;
    setDeals(last.deals);
    setHistory(h.slice(0, -1));
  }, []);

  return { deals, canUndo: history.length > 0, move, addNote, remove, add, importDeal, markContacted, applyAgent, undo };
}
