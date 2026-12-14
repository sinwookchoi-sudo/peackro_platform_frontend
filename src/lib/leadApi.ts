import type { Deal } from './deals';
import { request } from './http';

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

export const leadApi = {
  today: () => request<TodayRecommendations>('/api/lead-recommendations/today'),
  accept: (id: number, ow: string) =>
    request<Deal>(`/api/lead-recommendations/${id}/accept`, { method: 'POST', body: JSON.stringify({ ow }) }),
  dismiss: (id: number) => request<Recommendation>(`/api/lead-recommendations/${id}/dismiss`, { method: 'POST' }),
};
