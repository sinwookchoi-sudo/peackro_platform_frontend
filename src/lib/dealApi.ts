import type { Deal, SignalTone } from './deals';
import { request } from './http';

export type NewDeal = Pick<Deal, 'co' | 'ct' | 'ti' | 'ind' | 'v' | 'st' | 'ow'>;

export type Insights = {
  signals: { tone: SignalTone; text: string }[];
  nextAction: string;
};

const path = (id: string) => `/api/deals/${encodeURIComponent(id)}`;
const send = <T>(method: string, url: string, body?: unknown) =>
  request<T>(url, { method, body: body === undefined ? undefined : JSON.stringify(body) });

/** 딜 파이프라인 (백엔드 /api/deals, /api/history) */
export const dealApi = {
  list: () => request<Deal[]>('/api/deals'),
  insights: (id: string) => request<Insights>(`${path(id)}/insights`),
  add: (d: NewDeal) => send<Deal>('POST', '/api/deals', d),
  move: (id: string, st: number) => send<Deal>('PATCH', `${path(id)}/stage`, { st }),
  addNote: (id: string, t: string) => send<Deal>('POST', `${path(id)}/notes`, { t }),
  markContacted: (id: string) => send<Deal>('POST', `${path(id)}/contacted`),
  remove: (id: string) => send<void>('DELETE', path(id)),
  history: () => request<{ canUndo: boolean }>('/api/history'),
  undo: () => send<{ label: string; canUndo: boolean; deals: Deal[] }>('POST', '/api/history/undo'),
};
