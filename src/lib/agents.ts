/**
 * 멀티 에이전트 통신 (Multi-Agent Communication)
 *
 * 각 에이전트는 자기만의 비공개 상태를 갖고, 메시지 버스로 받은 메시지에만 반응해
 * 다른 에이전트에게 메시지(Envelope)를 보낸다. 에이전트끼리 상태를 직접 읽지 않는다.
 * 예: 바이어 에이전트의 예산 상한은 바이어만, 우리 하한가는 프라이싱 에이전트만 안다.
 *
 * 버스는 대기열(queue)에서 메시지를 하나씩 꺼내 수신자에게 전달하고(deliver),
 * 수신자가 내놓은 답장을 다시 대기열 끝에 넣는다. 화면은 이 전달 순서를 그대로 보여 준다.
 * 모든 함수는 순수 함수라서 방 상태를 그대로 localStorage 에 저장·복원할 수 있다.
 *
 * 지금 에이전트의 판단은 규칙 기반이다. 각 handler 를 LLM 호출로 바꿔도 버스·프로토콜은 그대로 쓴다.
 */
import { STAGES, type Deal, won } from './deals';

export type AgentId = 'manager' | 'seller' | 'research' | 'pricing' | 'legal' | 'buyer';
export type Side = 'us' | 'them' | 'human';
/** 메시지 수행문(performative). FIPA-ACL 을 단순화한 세일즈 협상 프로토콜 */
export type Act = 'request' | 'query' | 'inform' | 'propose' | 'counter' | 'accept' | 'reject' | 'confirm' | 'escalate';
/** internal: 우리 팀 에이전트끼리만, external: 고객사 에이전트와 주고받는 채널 */
export type Channel = 'internal' | 'external';
export type Scenario = 'price' | 'meeting';
export type Style = 'firm' | 'balanced' | 'flexible';
type Decision = 'counter' | 'meet' | 'perk' | 'escalate';
type Cmd = 'start' | 'note' | 'resume' | 'abort';

export type Body = {
  price?: number;
  ask?: number;
  bid?: number;
  round?: number;
  slots?: string[];
  slot?: string;
  perk?: string;
  floorPct?: number;
  style?: Style;
  decision?: Decision;
  cmd?: Cmd;
};

export type Envelope = {
  id: string;
  seq: number;
  from: AgentId;
  to: AgentId[];
  ch: Channel;
  act: Act;
  text: string;
  body?: Body;
  replyTo?: string;
  at: number;
};
type Draft = Omit<Envelope, 'id' | 'seq' | 'from' | 'at'>;

export type DealSnap = Pick<Deal, 'id' | 'co' | 'ct' | 'ti' | 'ind' | 'v' | 'st' | 'ow' | 'last' | 'hp' | 'memo'>;

type SellerPhase = 'idle' | 'gathering' | 'negotiating' | 'closing' | 'escalated' | 'done' | 'failed';
type SellerS = {
  phase: SellerPhase;
  brief: boolean;
  plan: boolean;
  ask: number;
  bid: number | null;
  round: number;
  final?: number;
  slot?: string;
  perk?: string;
};
type BuyerS = { max: number; bid: number | null; rb: number; perkSeen: boolean };
type PricingS = { floorPct: number; style: Style; perkUsed: boolean };
type States = { seller: SellerS; buyer: BuyerS; pricing: PricingS };

export type Room = {
  id: string;
  scenario: Scenario;
  deal: DealSnap;
  seed: number;
  seq: number;
  createdAt: number;
  /** 수신자에게 전달된 메시지 (대화 기록) */
  log: Envelope[];
  /** 버스에 실려 전달을 기다리는 메시지 */
  queue: Envelope[];
  states: States;
  applied: boolean;
};

export type Agent = { id: AgentId; name: string; side: Side; role: string; mono: string; knows: string };

export function agentsOf(r: Pick<Room, 'deal'>): Record<AgentId, Agent> {
  const d = r.deal;
  return {
    manager: { id: 'manager', name: `매니저 ${d.ow}`, side: 'human', role: '사람 · 위임·개입', mono: '나', knows: '전체 대화와 결과' },
    seller: { id: 'seller', name: '셀러 에이전트', side: 'us', role: `${d.ow} 대신 고객사와 협상`, mono: 'S', knows: '현재 제시가, 라운드' },
    research: { id: 'research', name: '리서치 에이전트', side: 'us', role: '고객사 정보 브리핑', mono: 'R', knows: '딜 기록, 메모, 건강도' },
    pricing: { id: 'pricing', name: '프라이싱 에이전트', side: 'us', role: '양보 폭·하한가 결정', mono: 'P', knows: '하한가, 협상 스타일 (비공개)' },
    legal: { id: 'legal', name: '계약 에이전트', side: 'us', role: '합의 조건 검토', mono: 'L', knows: '표준 계약 조건' },
    buyer: { id: 'buyer', name: `${d.co} 바이어 에이전트`, side: 'them', role: `${d.ct} ${d.ti} 대신 구매 검토`, mono: d.co.slice(0, 1), knows: '예산 상한 (비공개)' },
  };
}

export const ACT_LABEL: Record<Act, string> = {
  request: '요청', query: '질의', inform: '정보', propose: '제안', counter: '역제안',
  accept: '수락', reject: '거절', confirm: '확정', escalate: '에스컬레이션',
};
export const SCENARIO_LABEL: Record<Scenario, string> = { price: '가격 협상', meeting: '미팅 일정 조율' };
export const STYLE_LABEL: Record<Style, string> = { firm: '단호하게', balanced: '균형 있게', flexible: '유연하게' };
const STYLE_RATE: Record<Style, number> = { firm: 0.25, balanced: 0.38, flexible: 0.55 };

export type RoomStatus = 'running' | 'waiting' | 'escalated' | 'agreed' | 'failed';
export const STATUS_LABEL: Record<RoomStatus, string> = {
  running: '대화 중', waiting: '지시 대기', escalated: '매니저 판단 필요', agreed: '합의', failed: '결렬',
};

export function roomStatus(r: Room): RoomStatus {
  const p = r.states.seller.phase;
  if (p === 'done') return 'agreed';
  if (p === 'failed') return 'failed';
  if (r.queue.length) return 'running';
  return p === 'escalated' ? 'escalated' : 'waiting';
}

export const floorOf = (r: Room) => Math.round((r.deal.v * r.states.pricing.floorPct) / 100);

// ---------- 유틸 ----------
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
type Ctx = { room: Room; rnd: () => number };
const pick = <T,>(ctx: Ctx, a: T[]) => a[Math.floor(ctx.rnd() * a.length)];
const price = (v: number) => `${won(v)}원`;
/** 받침 유무에 따른 목적격 조사 */
const eul = (w: string) => ((w.charCodeAt(w.length - 1) - 0xac00) % 28 ? '을' : '를');

const DOW = ['일', '월', '화', '수', '목', '금', '토'];
function slots(ctx: Ctx, n: number, fromDay: number): string[] {
  const out: string[] = [];
  const d = new Date();
  d.setDate(d.getDate() + fromDay);
  while (out.length < n) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0 || d.getDay() === 6) continue;
    if (ctx.rnd() < 0.35) continue;
    const h = pick(ctx, [10, 11, 14, 15, 16]);
    out.push(`${d.getMonth() + 1}/${d.getDate()}(${DOW[d.getDay()]}) ${h}:00`);
  }
  return out;
}

const VALUE: Record<string, string> = {
  물류: '배차·재고 리포트를 자동화해 월말 마감 시간을 줄이는 데 맞췄습니다.',
  헬스케어: '의료 데이터 보안 요건을 기본으로 충족하는 구성입니다.',
  'IT 서비스': '기존 개발 도구와 API 로 바로 연동됩니다.',
  에너지: '현장 설비 데이터를 한 화면에서 볼 수 있게 했습니다.',
  교육: '학기 단위 운영 일정에 맞춰 단계적으로 도입할 수 있습니다.',
  건설: '현장별 공정 보고를 표준화하는 데 초점을 맞췄습니다.',
  금융: '금융권 보안 심사 체크리스트를 미리 준비해 두었습니다.',
  제조: '설비·품질 데이터 연동 사례가 많은 구성입니다.',
};
const valueLine = (ind: string) => VALUE[ind] ?? '도입 첫 분기 안에 효과를 확인할 수 있도록 온보딩을 포함했습니다.';
const OBJECTIONS = [
  '올해 남은 예산을 고려하면 부담스러운 금액입니다.',
  '비교 중인 다른 업체 견적보다 높습니다.',
  '도입 효과가 숫자로 확인되기 전이라 결재를 받기 어렵습니다.',
  '결재 라인에서 단가 조정 요청이 나왔습니다.',
];
const PERKS = ['온보딩 컨설팅 4회 무상', '첫 3개월 이용료 면제', '전담 CSM 배정과 분기 리뷰'];

// ---------- 에이전트 ----------
type Handler = (msg: Envelope, s: States, ctx: Ctx) => { s: States; out: Draft[] };

const to = (id: AgentId, ch: Channel, act: Act, text: string, body?: Body): Draft => ({ to: [id], ch, act, text, body });

/** 셀러: 매니저의 위임을 받아 리서치·프라이싱·계약 에이전트와 상의하며 바이어와 협상 */
const seller: Handler = (m, s, ctx) => {
  const r = ctx.room;
  const d = r.deal;
  let me = { ...s.seller };
  const out: Draft[] = [];
  const reply = (dr: Draft) => out.push({ ...dr, replyTo: m.id });

  const ready = () => me.brief && (r.scenario === 'meeting' || me.plan);
  const open = () => {
    me.phase = 'negotiating';
    if (r.scenario === 'price') {
      out.push(to('buyer', 'external', 'propose',
        `${d.ct} ${d.ti}님 측 에이전트께. ${d.co}에 맞춘 구성으로 ${price(me.ask)}을 제안드립니다. ${valueLine(d.ind)}`,
        { price: me.ask }));
    } else {
      const ss = slots(ctx, 3, 0);
      out.push(to('buyer', 'external', 'propose',
        `${d.ct} ${d.ti}님과 30분 소개 미팅을 요청드립니다. 가능한 시간은 ${ss.join(', ')}입니다.`, { slots: ss }));
    }
  };

  if (m.from === 'manager') {
    const cmd = m.body?.cmd;
    if (cmd === 'start') {
      me.phase = 'gathering';
      reply(to('research', 'internal', 'query', `${d.co} 브리핑 부탁합니다. 협상 전에 알아야 할 점 위주로요.`));
      if (r.scenario === 'price')
        reply(to('pricing', 'internal', 'request', `정가 ${price(d.v)} 기준으로 시작가와 양보 전략을 정해 주세요.`));
    } else if (cmd === 'abort') {
      me.phase = 'failed';
      out.push(to('buyer', 'external', 'reject', '이번에는 조건을 맞추기 어렵겠습니다. 다음 예산 시점에 다시 연락드리겠습니다.'));
      reply(to('manager', 'internal', 'inform', '지시대로 협상을 종료했습니다. 관계는 유지하는 톤으로 마무리했습니다.'));
    } else if (cmd === 'resume') {
      if (me.phase === 'escalated' && me.bid != null) {
        me.phase = 'negotiating';
        reply(to('pricing', 'internal', 'query', `매니저가 재개를 지시했습니다. 현재 우리 ${price(me.ask)}, 바이어 ${price(me.bid)}. 다음 수를 다시 봐 주세요.`,
          { ask: me.ask, bid: me.bid, round: me.round }));
      } else reply(to('manager', 'internal', 'inform', '지금은 재개할 협상이 없습니다.'));
    } else {
      reply(to('manager', 'internal', 'inform', `확인했습니다. “${m.text}” 를 이후 대화에 반영하겠습니다.`));
    }
    return { s: { ...s, seller: me }, out };
  }

  if (m.from === 'research' && m.act === 'inform') {
    me.brief = true;
    if (me.phase === 'gathering' && ready()) open();
  } else if (m.from === 'pricing' && m.act === 'inform') {
    const b = m.body ?? {};
    if (!b.decision && b.price != null) {
      me.ask = b.price;
      me.plan = true;
      if (me.phase === 'gathering' && ready()) open();
    } else if (b.decision === 'counter' && b.price != null) {
      me.ask = b.price;
      me.round++;
      out.push(to('buyer', 'external', 'counter',
        `${pick(ctx, ['말씀 이해합니다.', '검토 감사합니다.', '내부에서 다시 맞춰 봤습니다.'])} ${price(me.ask)}까지 조정하겠습니다. ${pick(ctx, [valueLine(d.ind), '도입 후 첫 분기 성과 리뷰도 함께 드립니다.', '이 금액은 이번 분기 계약 기준입니다.'])}`,
        { price: me.ask }));
    } else if (b.decision === 'perk' && b.price != null) {
      me.ask = b.price;
      me.perk = b.perk;
      me.round++;
      out.push(to('buyer', 'external', 'counter',
        `금액은 ${price(me.ask)}이 저희 한계입니다. 대신 ${b.perk}${eul(b.perk ?? '')} 포함해 드리겠습니다.`, { price: me.ask, perk: b.perk }));
    } else if (b.decision === 'meet' && b.price != null) {
      out.push(to('buyer', 'external', 'accept', `차이가 크지 않으니 ${price(b.price)}으로 맞추시죠.`, { price: b.price }));
    } else if (b.decision === 'escalate') {
      me.phase = 'escalated';
      out.push(to('manager', 'internal', 'escalate',
        `바이어가 ${price(me.bid ?? 0)}에서 더 올라오지 않습니다. 하한가 아래라 제 권한 밖입니다. 하한가를 낮춰 재개하거나 협상 종료를 지시해 주세요.`));
    }
  } else if (m.from === 'legal' && m.act === 'inform') {
    me.phase = 'done';
    out.push(to('buyer', 'external', 'confirm', `${price(me.final ?? 0)} 기준 계약서 초안을 ${d.ct}님께 보내 드리겠습니다. 감사합니다.`, { price: me.final }));
    out.push(to('manager', 'internal', 'inform', `합의 완료: ${price(me.final ?? 0)}${me.perk ? ` + ${me.perk}` : ''}. 딜에 반영할 수 있습니다.`, { price: me.final }));
  } else if (m.from === 'buyer') {
    const b = m.body ?? {};
    if (m.act === 'counter' && b.price != null) {
      me.bid = b.price;
      reply(to('pricing', 'internal', 'query', `바이어가 ${price(b.price)}으로 역제안했습니다. 우리는 ${price(me.ask)}. 다음 수를 정해 주세요.`,
        { ask: me.ask, bid: b.price, round: me.round }));
    } else if (m.act === 'counter' && b.slots) {
      const slot = ctx.rnd() < 0.75 ? b.slots[0] : b.slots[b.slots.length - 1];
      me.slot = slot;
      out.push(to('buyer', 'external', 'confirm', `${slot}로 확정하겠습니다. ${d.ow} 매니저 명의로 초대장을 보내 드립니다.`, { slot }));
    } else if ((m.act === 'accept' || m.act === 'confirm') && b.slot) {
      me.slot = b.slot;
      if (m.act === 'accept') out.push(to('buyer', 'external', 'confirm', `${b.slot}로 확정합니다. 초대장 보내 드리겠습니다.`, { slot: b.slot }));
    } else if ((m.act === 'accept' || m.act === 'confirm') && b.price != null) {
      me.final = b.price;
      me.phase = 'closing';
      reply(to('legal', 'internal', 'request', `${price(b.price)}에 합의했습니다${me.perk ? ` (부가 조건: ${me.perk})` : ''}. 계약 조건 검토 부탁합니다.`,
        { price: b.price, perk: me.perk }));
    } else if (m.act === 'query' && me.slot) {
      me.phase = 'done';
      out.push(to('buyer', 'external', 'inform',
        `현재 ${d.ind} 업무 흐름과 가장 손이 많이 가는 보고 업무 한두 가지만 알려 주시면 됩니다. 나머지는 저희가 준비하겠습니다.`));
      out.push(to('manager', 'internal', 'inform', `미팅 확정: ${me.slot}. 딜에 반영할 수 있습니다.`, { slot: me.slot }));
    } else if (m.act === 'reject') {
      me.phase = 'failed';
      out.push(to('manager', 'internal', 'inform', '바이어가 협상을 중단했습니다.'));
    }
  }
  return { s: { ...s, seller: me }, out };
};

/** 리서치: 딜 기록을 근거로 브리핑 */
const research: Handler = (m, s, ctx) => {
  if (m.act !== 'query') return { s, out: [] };
  const d = ctx.room.deal;
  const mood = d.hp >= 70 ? '구매 의지가 높은 편입니다.' : d.hp >= 45 ? '관심은 있지만 확신이 부족합니다.' : '우선순위가 낮을 수 있어 가치 설명이 먼저입니다.';
  return {
    s,
    out: [{
      ...to('seller', 'internal', 'inform',
        `${d.co}(${d.ind}) · ${d.ct} ${d.ti}. 현재 ${STAGES[d.st].k} 단계, 건강도 ${d.hp}점, 마지막 연락 ${d.last}일 전. 최근 메모 “${d.memo || '없음'}”. ${mood}`),
      replyTo: m.id,
    }],
  };
};

/** 프라이싱: 하한가·스타일을 혼자 알고, 셀러의 질의마다 다음 수를 정한다 */
const pricing: Handler = (m, s, ctx) => {
  const r = ctx.room;
  const list = r.deal.v;
  let me = { ...s.pricing };
  const out: Draft[] = [];
  const floor = Math.round((list * me.floorPct) / 100);
  const reply = (act: Act, text: string, body?: Body) => out.push({ ...to(m.from, 'internal', act, text, body), replyTo: m.id });

  if (m.from === 'manager' && m.act === 'inform') {
    me = { ...me, floorPct: m.body?.floorPct ?? me.floorPct, style: m.body?.style ?? me.style };
    const f = Math.round((list * me.floorPct) / 100);
    reply('inform', `반영했습니다. 하한가 ${price(f)}(정가의 ${me.floorPct}%), 스타일 ‘${STYLE_LABEL[me.style]}’.`);
  } else if (m.act === 'request') {
    reply('inform',
      `정가 ${price(list)}으로 시작합니다. 하한가는 ${price(floor)}(정가의 ${me.floorPct}%)이고 바이어에게는 알리지 않습니다. 스타일 ‘${STYLE_LABEL[me.style]}’: 라운드마다 남은 차이의 ${Math.round(STYLE_RATE[me.style] * 100)}%만 양보합니다.`,
      { price: list });
  } else if (m.act === 'query' && m.body?.ask != null && m.body.bid != null) {
    const { ask, bid } = m.body;
    const round = m.body.round ?? 0;
    const gap = ask - bid;
    const tol = Math.max(1, Math.round(list * 0.03));
    if (gap <= tol) {
      const mid = Math.max(floor, Math.round((ask + bid) / 2));
      reply('inform', `차이 ${price(gap)}, 정가의 3% 이내입니다. 중간값 ${price(mid)}으로 합의를 제안하세요.`, { decision: 'meet', price: mid });
    } else if (round >= 8) {
      reply('inform', '8라운드가 지나도 수렴하지 않습니다. 매니저에게 넘기세요.', { decision: 'escalate' });
    } else {
      const next = Math.max(floor, Math.round(ask - gap * STYLE_RATE[me.style]));
      if (next < ask) {
        reply('inform', `남은 차이 ${price(gap)}. ${price(next)}까지만 내려가세요${next === floor ? ' (하한가 도달)' : ''}.`, { decision: 'counter', price: next });
      } else if (!me.perkUsed) {
        me.perkUsed = true;
        const perk = pick(ctx, PERKS);
        reply('inform', `하한가 ${price(floor)}에 닿았습니다. 금액 대신 ‘${perk}’ 카드를 한 번 쓰세요.`, { decision: 'perk', price: floor, perk });
      } else {
        reply('inform', `하한가 ${price(floor)}에서 더 내려갈 수 없고 비가격 카드도 이미 썼습니다. 매니저 판단이 필요합니다.`, { decision: 'escalate' });
      }
    }
  }
  return { s: { ...s, pricing: me }, out };
};

/** 계약: 합의 금액을 받아 표준 조건을 붙인다 */
const legal: Handler = (m, s, ctx) => {
  if (m.act !== 'request' || m.body?.price == null) return { s, out: [] };
  const list = ctx.room.deal.v;
  const off = Math.round((1 - m.body.price / list) * 100);
  return {
    s,
    out: [{
      ...to('seller', 'internal', 'inform',
        `검토 완료. 정가 대비 ${off > 0 ? `-${off}%` : '할인 없음'}, 계약 기간 12개월, 대금은 계약 후 30일 내 지급${m.body.perk ? `, 부가 조건 ‘${m.body.perk}’ 명시` : ''}. 하한가 위 합의라 추가 결재는 필요 없습니다.`),
      replyTo: m.id,
    }],
  };
};

/** 바이어: 고객사 측. 예산 상한(max)은 자기만 알고, 외부 채널 메시지만 받는다 */
const buyer: Handler = (m, s, ctx) => {
  const d = ctx.room.deal;
  let me = { ...s.buyer };
  const out: Draft[] = [];
  const reply = (act: Act, text: string, body?: Body) => out.push({ ...to('seller', 'external', act, text, body), replyTo: m.id });
  const b = m.body ?? {};

  if (b.slots && (m.act === 'propose' || m.act === 'counter')) {
    if (ctx.rnd() < 0.3 + d.hp / 200) {
      const slot = pick(ctx, b.slots);
      reply('accept', `${slot}에 ${d.ct} ${d.ti}님 참석 가능합니다.`, { slot });
    } else {
      const alt = slots(ctx, 2, 3);
      reply('counter', `제시하신 시간은 ${d.ct}님 일정과 겹칩니다. ${alt.join(' 또는 ')}은 어떠신가요?`, { slots: alt });
    }
  } else if (m.act === 'confirm' && b.slot) {
    reply('query', `확정 감사합니다. 미팅 전에 저희가 준비할 자료가 있을까요?`);
  } else if ((m.act === 'propose' || m.act === 'counter') && b.price != null) {
    if (b.perk && !me.perkSeen) {
      me.perkSeen = true;
      me.max = Math.round(me.max * 1.06);
    }
    if (b.price <= me.max) {
      reply('accept', `${b.perk ? `${b.perk} 조건이라면 ` : ''}${price(b.price)}에 진행하겠습니다. 계약서 초안 부탁드립니다.`, { price: b.price });
    } else {
      const next = me.bid == null ? Math.round(me.max * 0.8) : Math.min(me.max, Math.round(me.bid + (me.max - me.bid) * me.rb));
      const stuck = me.bid != null && next <= me.bid;
      me.bid = Math.max(next, me.bid ?? 0);
      reply('counter',
        stuck
          ? `${price(me.bid)}이 저희 예산 상한입니다. 더 올리기는 어렵습니다.`
          : `${pick(ctx, OBJECTIONS)} ${price(me.bid)}이면 내부 결재를 올려 보겠습니다.`,
        { price: me.bid });
    }
  } else if (m.act === 'accept' && b.price != null) {
    if (b.price <= me.max + Math.max(1, Math.round(d.v * 0.03))) reply('confirm', `좋습니다. ${price(b.price)}으로 합의하겠습니다.`, { price: b.price });
    else reply('counter', `그 금액도 저희에겐 어렵습니다. ${price(me.bid ?? me.max)}이 최선입니다.`, { price: me.bid ?? me.max });
  }
  return { s: { ...s, buyer: me }, out };
};

const HANDLERS: Partial<Record<AgentId, Handler>> = { seller, research, pricing, legal, buyer };

// ---------- 메시지 버스 ----------
function enqueue(r: Room, from: AgentId, drafts: Draft[]): Room {
  const agents = agentsOf(r);
  let seq = r.seq;
  const queue = [...r.queue];
  for (const dr of drafts) {
    // 채널 규칙: 내부 채널 메시지는 고객사 에이전트에게 전달하지 않는다.
    const rcpt = dr.ch === 'internal' ? dr.to.filter((id) => agents[id].side !== 'them') : dr.to;
    if (!rcpt.length) continue;
    seq++;
    queue.push({ ...dr, to: rcpt, from, id: `${r.id}:${seq}`, seq, at: Date.now() });
  }
  return { ...r, seq, queue };
}

/** 버스: 대기열 맨 앞 메시지를 수신자들에게 전달하고, 그들의 답장을 대기열에 넣는다. */
export function deliver(r: Room): Room {
  const [msg, ...rest] = r.queue;
  if (!msg) return r;
  let room: Room = { ...r, queue: rest, log: [...r.log, msg] };
  for (const id of msg.to) {
    const h = HANDLERS[id];
    if (!h) continue; // 매니저(사람)는 자동으로 답하지 않는다.
    const ctx = { room, rnd: rng(room.seed + msg.seq * 7919 + id.length) };
    const { s, out } = h(msg, room.states, ctx);
    room = enqueue({ ...room, states: s }, id, out);
  }
  return room;
}

/** 사람(매니저)이 버스에 메시지를 올린다. */
export function sendAsManager(r: Room, draft: Draft): Room {
  return enqueue(r, 'manager', [draft]);
}

export function createRoom(deal: Deal, scenario: Scenario, style: Style, floorPct: number): Room {
  const id = 'room' + Date.now().toString(36);
  const snap: DealSnap = {
    id: deal.id, co: deal.co, ct: deal.ct, ti: deal.ti, ind: deal.ind, v: deal.v, st: deal.st,
    ow: deal.ow, last: deal.last, hp: deal.hp, memo: deal.memo,
  };
  const room: Room = {
    id, scenario, deal: snap, seed: Math.floor(Math.random() * 1e9), seq: 0, createdAt: Date.now(),
    log: [], queue: [], applied: false,
    states: {
      seller: { phase: 'idle', brief: false, plan: false, ask: deal.v, bid: null, round: 0 },
      // 고객사 예산 상한: 건강도가 높을수록 정가에 가깝다. 바이어 에이전트만 안다.
      buyer: { max: Math.round(deal.v * (0.68 + deal.hp / 300)), bid: null, rb: 0.35 + deal.hp / 400, perkSeen: false },
      pricing: { floorPct, style, perkUsed: false },
    },
  };
  const goal = scenario === 'price'
    ? `${deal.co} 건 가격 협상을 맡깁니다. 정가 ${price(deal.v)}, 하한가는 정가의 ${floorPct}%, ${STYLE_LABEL[style]} 진행해 주세요.`
    : `${deal.co} ${deal.ct} ${deal.ti}님과 첫 미팅 일정을 잡아 주세요.`;
  return sendAsManager(room, { to: ['seller'], ch: 'internal', act: 'request', text: goal, body: { cmd: 'start' } });
}

export type Outcome = { price?: number; slot?: string; perk?: string };
export function outcomeOf(r: Room): Outcome | null {
  if (roomStatus(r) !== 'agreed') return null;
  const s = r.states.seller;
  return r.scenario === 'price' ? { price: s.final, perk: s.perk } : { slot: s.slot };
}
