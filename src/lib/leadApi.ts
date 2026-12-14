import type { Deal } from './deals';

/** DART 공시 기반 추천 리드 (백엔드 /api/lead-recommendations) */
export type Recommendation = {
  id: number;
  date: string;
  corpCode: string;
  corpName: string;
  stockCode: string | null;
  market: string;
  ceo: string | null;
  industry: string | null;
  industryCode: string | null;
  address: string | null;
  homepage: string | null;
  phone: string | null;
  reportName: string;
  reportDate: string;
  reason: string;
  dartUrl: string;
  status: 'NEW' | 'ADDED' | 'DISMISSED';
  dealId: string | null;
};

export type TodayRecommendations = {
  date: string;
  configured: boolean;
  message: string | null;
  items: Recommendation[];
};

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { headers: { 'Content-Type': 'application/json' }, ...init });
  } catch {
    throw new Error('백엔드 서버에 연결할 수 없습니다. 서버가 실행 중인지 확인하세요.');
  }
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message ?? `요청에 실패했습니다 (HTTP ${res.status})`);
  }
  return res.json();
}

export const leadApi = {
  today: () => request<TodayRecommendations>('/api/lead-recommendations/today'),
  accept: (id: number, ow: string) =>
    request<Deal>(`/api/lead-recommendations/${id}/accept`, { method: 'POST', body: JSON.stringify({ ow }) }),
  dismiss: (id: number) => request<Recommendation>(`/api/lead-recommendations/${id}/dismiss`, { method: 'POST' }),
};
