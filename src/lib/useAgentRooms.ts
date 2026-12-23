import { useCallback, useEffect, useState } from 'react';
import type { Deal } from './deals';
import { STYLE_LABEL, createRoom, deliver, sendAsManager, type Room, type Scenario, type Style } from './agents';

const KEY = 'agent-rooms-v1';

function load(): Room[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (Array.isArray(parsed)) return parsed;
  } catch {
    /* ignore */
  }
  return [];
}

/** 에이전트 대화방 목록 + localStorage 저장. 메시지 전달은 agents.ts 의 버스가 맡는다. */
export function useAgentRooms() {
  const [rooms, setRooms] = useState<Room[]>(load);

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(rooms));
    } catch {
      /* ignore */
    }
  }, [rooms]);

  const patch = useCallback((id: string, fn: (r: Room) => Room) => setRooms((rs) => rs.map((r) => (r.id === id ? fn(r) : r))), []);

  const open = useCallback((deal: Deal, scenario: Scenario, style: Style, floorPct: number) => {
    const r = createRoom(deal, scenario, style, floorPct);
    setRooms((rs) => [r, ...rs]);
    return r.id;
  }, []);

  const step = useCallback((id: string) => patch(id, deliver), [patch]);

  const say = useCallback(
    (id: string, text: string) =>
      patch(id, (r) => sendAsManager(r, { to: ['seller'], ch: 'internal', act: 'request', text, body: { cmd: 'note' } })),
    [patch],
  );

  const tune = useCallback(
    (id: string, floorPct: number, style: Style) =>
      patch(id, (r) =>
        sendAsManager(r, {
          to: ['pricing'], ch: 'internal', act: 'inform',
          text: `협상 기준 변경: 하한가 정가의 ${floorPct}%, 스타일 ‘${STYLE_LABEL[style]}’.`, body: { floorPct, style },
        }),
      ),
    [patch],
  );

  const resume = useCallback(
    (id: string) =>
      patch(id, (r) => sendAsManager(r, { to: ['seller'], ch: 'internal', act: 'request', text: '새 기준으로 협상을 재개하세요.', body: { cmd: 'resume' } })),
    [patch],
  );

  const abort = useCallback(
    (id: string) =>
      patch(id, (r) => sendAsManager(r, { to: ['seller'], ch: 'internal', act: 'request', text: '이 협상은 여기서 종료하세요.', body: { cmd: 'abort' } })),
    [patch],
  );

  const markApplied = useCallback((id: string) => patch(id, (r) => ({ ...r, applied: true })), [patch]);
  const remove = useCallback((id: string) => setRooms((rs) => rs.filter((r) => r.id !== id)), []);

  return { rooms, open, step, say, tune, resume, abort, markApplied, remove };
}
