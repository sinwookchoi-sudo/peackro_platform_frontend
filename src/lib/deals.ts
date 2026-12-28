export type Stage = { k: string; p: number };
export type LogEntry = { d: string; t: string; date: string }; // M/D, 내용, ISO 날짜
/** 백엔드 DealResponse 와 같은 형태 */
export type Deal = {
  id: string;
  co: string; // 회사
  ct: string; // 담당자
  ti: string; // 직책
  ind: string; // 업종
  v: number; // 예상 금액 (백만원)
  st: number; // 단계 index
  ow: string; // 영업 담당
  last: number; // 마지막 연락 후 일수
  hp: number; // 건강도
  memo: string;
  log: LogEntry[]; // 오래된 순
  lastContactDate: string; // ISO 날짜
};
export type SignalTone = 'good' | 'bad' | '';

export const STAGES: Stage[] = [
  { k: '리드', p: 10 },
  { k: '미팅', p: 25 },
  { k: '제안', p: 50 },
  { k: '협상', p: 75 },
  { k: '계약', p: 100 },
];
export const WON_STAGE = STAGES.length - 1;
export const OWNERS = ['김서연', '박준호', '이하늘', '최민재'];

/** 백만원 단위 금액을 읽기 쉬운 한국어 단위로 */
export function won(v: number): string {
  const trim = (n: number) => n.toFixed(1).replace(/\.0$/, '');
  if (v >= 10000) return trim(v / 10000) + '백억';
  if (v >= 100) return trim(v / 100) + '억';
  return v + '백만';
}

export const healthClass = (h: number) => (h >= 70 ? '' : h >= 45 ? 'mid' : 'low');
export const isOpen = (d: Deal) => d.st < WON_STAGE;
/** 재연락 안내 기준: 진행 중이면서 15일 이상 무연락 */
export const FOLLOW_UP_DAYS = 15;
export const needsFollowUp = (d: Deal) => d.st < WON_STAGE && d.last >= FOLLOW_UP_DAYS;
export const isRisky = (d: Deal) => isOpen(d) && (d.last >= 14 || d.hp < 45);

export function signals(d: Deal): [SignalTone, string][] {
  const s: [SignalTone, string][] = [];
  if (d.st === WON_STAGE) s.push(['good', '계약 완료. 온보딩과 확장 기회를 확인하세요.']);
  if (d.last >= 14 && isOpen(d)) s.push(['bad', `${d.last}일 동안 연락 없음`]);
  if (d.hp < 45 && isOpen(d)) s.push(['bad', `딜 건강도 ${d.hp}점으로 낮음`]);
  if (d.v >= 400 && isOpen(d)) s.push(['', `대형 딜(${won(d.v)}원). 임원 스폰서 확보 권장`]);
  if (d.hp >= 80 && isOpen(d)) s.push(['good', '구매 신호가 강함']);
  if (d.memo) s.push(['', `최근 메모: ${d.memo}`]);
  return s;
}

export function nextAction(d: Deal): string {
  if (d.st === WON_STAGE) return '킥오프 미팅 잡고 성공 지표 합의';
  if (d.last >= 14) return `${d.ct} ${d.ti || ''}님께 근황 확인 연락`;
  return ['첫 미팅 일정 잡기', '니즈 정리 후 맞춤 제안서 작성', '제안서 리뷰 미팅 진행', '최종 조건 정리와 결재 라인 확인'][d.st];
}
