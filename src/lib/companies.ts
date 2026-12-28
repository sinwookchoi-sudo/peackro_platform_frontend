import type { Deal } from './deals';

/** 같은 회사의 딜을 묶은 것. 대표 정보(업종·이름)는 가장 최근에 연락한 딜 기준. */
export type Company = {
  key: string;
  name: string;
  industry: string;
  /** 최근 연락 순 */
  deals: Deal[];
  amount: number;
  /** 마지막 연락 후 일수 (가장 최근 딜) */
  last: number;
  /** 가장 낮은 딜 건강도 */
  health: number;
  owners: string[];
};

/** "(주)한빛물류", "주식회사 한빛물류", "한빛 물류" 를 같은 회사로 본다. 백엔드 DealService.companyKey 와 같은 규칙. */
export const companyKey = (name: string) =>
  name.replace(/주식회사|\(주\)|㈜|\s+/g, '').toLowerCase();

export function toCompanies(deals: Deal[]): Company[] {
  const groups = new Map<string, Deal[]>();
  for (const d of deals) {
    const key = companyKey(d.co);
    const group = groups.get(key);
    if (group) group.push(d);
    else groups.set(key, [d]);
  }
  return [...groups].map(([key, group]) => {
    const sorted = [...group].sort((a, b) => a.last - b.last);
    return {
      key,
      name: sorted[0].co,
      industry: sorted[0].ind,
      deals: sorted,
      amount: sorted.reduce((sum, d) => sum + d.v, 0),
      last: sorted[0].last,
      health: Math.min(...sorted.map((d) => d.hp)),
      owners: [...new Set(sorted.map((d) => d.ow))],
    };
  });
}
