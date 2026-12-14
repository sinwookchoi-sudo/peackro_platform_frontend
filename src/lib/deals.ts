export type Stage = { k: string; p: number };
export type LogEntry = { d: string; t: string };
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
  log: LogEntry[];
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

type SeedRow = [string, string, string, string, number, number, string, number, number, string];
const SEED: SeedRow[] = [
  ['한빛물류', '정우성', '물류팀장', '물류', 180, 3, '김서연', 2, 82, '회의록에서 예산 확정 언급'],
  ['누리헬스케어', '오지민', '구매 이사', '헬스케어', 420, 3, '박준호', 9, 64, '경쟁사 견적 비교 중'],
  ['다온테크', '서강민', 'CTO', 'IT 서비스', 95, 2, '이하늘', 4, 71, '기술 검토 요청'],
  ['푸른에너지', '윤채원', '사업개발 매니저', '에너지', 650, 2, '김서연', 18, 38, '의사결정자 미팅 미확보'],
  ['미래로교육', '한도윤', '운영 본부장', '교육', 60, 1, '최민재', 5, 77, '데모 일정 조율 중'],
  ['세움건설', '배지훈', '기획실장', '건설', 300, 1, '박준호', 21, 33, '두 번 연속 미팅 연기'],
  ['라온푸드', '신예린', '마케팅 팀장', '식품', 45, 0, '이하늘', 1, 60, '웨비나 참석 후 문의'],
  ['가온모빌리티', '문태양', '전략 이사', '모빌리티', 220, 0, '최민재', 3, 55, '아웃바운드 응답'],
  ['청솔제약', '류하은', 'IT 기획', '제약', 510, 3, '김서연', 6, 88, '법무 검토만 남음'],
  ['별빛리테일', '장민서', '영업 본부장', '유통', 130, 2, '최민재', 11, 58, '제안서 피드백 대기'],
  ['하람금융', '권도현', '디지털 전략', '금융', 780, 1, '박준호', 7, 69, '보안 심사 서류 요청'],
  ['초록농산', '임수아', '대표', '농업', 30, 0, '이하늘', 27, 22, '첫 연락 후 무응답'],
  ['단비소프트', '조현우', '개발 리드', 'IT 서비스', 75, 4, '이하늘', 2, 95, '계약 체결 완료'],
  ['바른회계법인', '홍지아', '파트너', '전문 서비스', 140, 4, '김서연', 12, 90, '계약 체결 완료'],
  ['솔빛화학', '노승민', '조달 팀장', '제조', 360, 2, '박준호', 15, 45, '예산 다음 분기로 이월 가능성'],
  ['해밀호텔', '강유나', '총지배인', '숙박', 85, 1, '최민재', 3, 73, '현장 방문 확정'],
  ['나래항공부품', '송재원', '품질 이사', '제조', 240, 0, '김서연', 8, 50, '전시회 명함 리드'],
  ['은하미디어', '유다인', '콘텐츠 본부장', '미디어', 110, 3, '이하늘', 4, 79, '최종 단가 협의 중'],
];

export const INDUSTRIES = [...new Set(SEED.map((r) => r[3]))];

export function dayStr(daysAgo: number): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - daysAgo);
  return `${d.getMonth() + 1}/${d.getDate()}`;
}

export function seedDeals(): Deal[] {
  return SEED.map((r, i) => ({
    id: 'd' + (i + 1),
    co: r[0], ct: r[1], ti: r[2], ind: r[3], v: r[4], st: r[5], ow: r[6],
    last: r[7], hp: r[8], memo: r[9],
    log: [{ d: dayStr(r[7]), t: r[9] }],
  }));
}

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
