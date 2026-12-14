/** OpenDART 공시 데이터로 매일 새 리드 후보를 고른다. */

export const DAILY_COUNT = 5;
const LOOKBACK_DAYS = 7;
const CACHE_KEY = 'lead-recs-v1';

export type LeadRec = {
  corpCode: string;
  name: string;
  market: string; // 유가증권 / 코스닥 / 코넥스 / 기타
  ceo: string;
  industry: string;
  homepage: string;
  address: string;
  reason: string; // 추천 근거 공시명
  reasonDate: string; // YYYY.MM.DD
  reportUrl: string;
};

export type RecResult = { date: string; source: 'dart' | 'sample'; leads: LeadRec[]; error?: string };

type DartList = {
  status: string;
  message: string;
  list?: { corp_code: string; corp_name: string; corp_cls: string; report_nm: string; rcept_no: string; rcept_dt: string }[];
};
type DartCompany = {
  status: string;
  ceo_nm?: string;
  induty_code?: string;
  hm_url?: string;
  adres?: string;
};

const MARKETS: Record<string, string> = { Y: '유가증권', K: '코스닥', N: '코넥스', E: '기타' };

/** 한국표준산업분류(KSIC) 앞 2자리 → 앱에서 쓰는 업종 이름 */
export function industryName(code?: string): string {
  const n = parseInt((code ?? '').slice(0, 2), 10);
  if (!n) return '기타';
  const table: [number, number, string][] = [
    [1, 3, '농업'], [5, 8, '광업'], [10, 12, '식품'], [13, 19, '제조'], [20, 20, '화학'], [21, 21, '제약'],
    [22, 34, '제조'], [35, 39, '에너지'], [41, 42, '건설'], [45, 47, '유통'], [49, 52, '물류'], [55, 56, '숙박'],
    [58, 60, '미디어'], [61, 63, 'IT 서비스'], [64, 66, '금융'], [68, 68, '부동산'], [70, 76, '전문 서비스'],
    [85, 85, '교육'], [86, 87, '헬스케어'],
  ];
  return table.find(([a, b]) => n >= a && n <= b)?.[2] ?? '기타';
}

export const ymd = (d: Date) =>
  `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
const dotted = (s: string) => `${s.slice(0, 4)}.${s.slice(4, 6)}.${s.slice(6, 8)}`;

/** 날짜 문자열로 시드를 만든 결정적 셔플: 같은 날에는 같은 추천이 나온다 */
function seededShuffle<T>(arr: T[], seed: string): T[] {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  const rand = () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function dart<T extends { status: string }>(path: string, params: Record<string, string>): Promise<T> {
  const res = await fetch(`/api/dart/${path}?${new URLSearchParams(params)}`);
  if (!res.ok) throw new Error(`OpenDART 응답 오류 (HTTP ${res.status})`);
  const body = (await res.json()) as T & { message?: string };
  if (body.status !== '000' && body.status !== '013') throw new Error(`OpenDART: ${body.message ?? body.status}`);
  return body;
}

/**
 * 최근 공시를 낸 상장사 중 아직 파이프라인에 없는 회사를 골라 5개 추천.
 * round를 올리면 같은 날 다른 5개를 고른다.
 */
export async function fetchDartLeads(exclude: Set<string>, date: Date, round: number): Promise<LeadRec[]> {
  const end = new Date(date);
  const begin = new Date(date);
  begin.setDate(begin.getDate() - LOOKBACK_DAYS);

  const list = await dart<DartList>('list.json', {
    bgn_de: ymd(begin),
    end_de: ymd(end),
    last_reprt_at: 'Y',
    page_count: '100',
  });

  const seen = new Set<string>();
  const candidates = (list.list ?? []).filter((r) => {
    if (!['Y', 'K', 'N'].includes(r.corp_cls)) return false;
    if (seen.has(r.corp_code) || exclude.has(r.corp_name)) return false;
    seen.add(r.corp_code);
    return true;
  });
  const picked = seededShuffle(candidates, ymd(date)).slice(round * DAILY_COUNT, (round + 1) * DAILY_COUNT);

  return Promise.all(
    picked.map(async (r) => {
      const c = await dart<DartCompany>('company.json', { corp_code: r.corp_code }).catch(() => ({}) as DartCompany);
      const hm = c.hm_url?.trim() ?? '';
      return {
        corpCode: r.corp_code,
        name: r.corp_name,
        market: MARKETS[r.corp_cls] ?? '기타',
        ceo: c.ceo_nm?.trim() || '대표이사',
        industry: industryName(c.induty_code),
        homepage: hm && !/^https?:\/\//.test(hm) ? `http://${hm}` : hm,
        address: c.adres?.trim() ?? '',
        reason: r.report_nm.trim(),
        reasonDate: dotted(r.rcept_dt),
        reportUrl: `https://dart.fss.or.kr/dsaf001/main.do?rcpNo=${r.rcept_no}`,
      };
    }),
  );
}

/** DART에 연결할 수 없을 때 화면을 보여주기 위한 가상의 샘플 */
const SAMPLE: Omit<LeadRec, 'reasonDate' | 'reportUrl'>[] = [
  { corpCode: 's1', name: '새봄바이오', market: '코스닥', ceo: '김도하', industry: '제약', homepage: '', address: '경기도 성남시', reason: '신규시설투자등' },
  { corpCode: 's2', name: '한결정밀', market: '유가증권', ceo: '이준서', industry: '제조', homepage: '', address: '경상남도 창원시', reason: '단일판매ㆍ공급계약체결' },
  { corpCode: 's3', name: '온새미로보틱스', market: '코스닥', ceo: '박시우', industry: '제조', homepage: '', address: '대전광역시 유성구', reason: '유상증자결정' },
  { corpCode: 's4', name: '도담커머스', market: '코스닥', ceo: '최윤아', industry: '유통', homepage: '', address: '서울특별시 강남구', reason: '타법인주식및출자증권취득결정' },
  { corpCode: 's5', name: '마루클라우드', market: '코넥스', ceo: '정하람', industry: 'IT 서비스', homepage: '', address: '서울특별시 마포구', reason: '주요사항보고서(전환사채권발행결정)' },
  { corpCode: 's6', name: '그린나래에너지', market: '유가증권', ceo: '윤서진', industry: '에너지', homepage: '', address: '울산광역시 남구', reason: '신규시설투자등' },
  { corpCode: 's7', name: '하늘빛물산', market: '코스닥', ceo: '장태오', industry: '물류', homepage: '', address: '인천광역시 중구', reason: '영업양수결정' },
  { corpCode: 's8', name: '여울헬스', market: '코스닥', ceo: '한소율', industry: '헬스케어', homepage: '', address: '서울특별시 송파구', reason: '단일판매ㆍ공급계약체결' },
  { corpCode: 's9', name: '아라교육', market: '코넥스', ceo: '오지후', industry: '교육', homepage: '', address: '부산광역시 해운대구', reason: '유형자산양수결정' },
  { corpCode: 's10', name: '누비금융서비스', market: '유가증권', ceo: '서은호', industry: '금융', homepage: '', address: '서울특별시 영등포구', reason: '타법인주식및출자증권취득결정' },
];

export function sampleLeads(exclude: Set<string>, date: Date, round: number): LeadRec[] {
  const pool = seededShuffle(SAMPLE.filter((s) => !exclude.has(s.name)), ymd(date));
  const d = new Date(date);
  return pool.slice(round * DAILY_COUNT, (round + 1) * DAILY_COUNT).map((s, i) => {
    d.setDate(date.getDate() - (i % 3));
    return { ...s, reasonDate: dotted(ymd(d)), reportUrl: '' };
  });
}

/** 오늘 추천 결과를 날짜·회차별로 캐시해서 하루에 한 번만 DART를 호출한다 */
export async function getDailyLeads(exclude: Set<string>, round = 0, force = false): Promise<RecResult> {
  const today = new Date();
  const date = ymd(today);
  const cacheId = `${date}#${round}`;
  if (!force) {
    try {
      const cached = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null');
      if (cached?.id === cacheId && cached.result?.source === 'dart') return cached.result as RecResult;
    } catch {
      /* ignore */
    }
  }
  try {
    const leads = await fetchDartLeads(exclude, today, round);
    const result: RecResult = { date, source: 'dart', leads };
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ id: cacheId, result }));
    } catch {
      /* ignore */
    }
    return result;
  } catch (e) {
    return { date, source: 'sample', leads: sampleLeads(exclude, today, round), error: (e as Error).message };
  }
}
