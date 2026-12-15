export type ObjKind =
  | 'wall' | 'buddha' | 'table' | 'incense' | 'pillar' | 'cushion' | 'lotus' | 'portal'
  | 'pagoda' | 'pavilion' | 'bell' | 'tree' | 'lantern' | 'stone' | 'pond';

export interface Obj {
  id: string;
  kind: ObjKind;
  x: number;
  y: number;
  w: number;
  h: number;
  solid?: boolean;
  to?: string;
  label?: string;
  variant?: string;
}

export interface BotSpec {
  name: string;
  hue: number;
  monk?: boolean;
  /** 목탁을 치며 한 방석에 계속 앉아 있는 스님 */
  moktakAt?: string;
}

export interface Room {
  id: string;
  name: string;
  hanja: string;
  sub: string;
  floor: 'maru' | 'madang' | 'sup';
  w: number;
  h: number;
  spawn: { x: number; y: number };
  objects: Obj[];
  paths?: { x: number; y: number; w: number; h: number }[];
  trail?: [number, number][];
  bots: BotSpec[];
  lines: string[];
}

const cushions: Obj[] = [];
for (let j = 0; j < 3; j++)
  for (let i = 0; i < 5; i++)
    cushions.push({ id: `c-${i}-${j}`, kind: 'cushion', x: 7.1 + i * 2.2, y: 6.9 + j * 1.9, w: 1, h: 1 });

const pine = (id: string, x: number, y: number, s = 1.5, variant = 'pine'): Obj => ({ id, kind: 'tree', x, y, w: s, h: s, solid: true, variant });

export const ROOMS: Record<string, Room> = {
  maru: {
    id: 'maru',
    name: '대웅전 마루',
    hanja: '大雄殿',
    sub: '목탁 소리 사이로 향이 오르는 법당',
    floor: 'maru',
    w: 24,
    h: 15,
    spawn: { x: 12, y: 12.6 },
    objects: [
      { id: 'wall', kind: 'wall', x: 0, y: 0, w: 24, h: 2, solid: true },
      { id: 'buddha', kind: 'buddha', x: 10.25, y: 1.4, w: 3.5, h: 3.3, solid: true, label: '본존불' },
      { id: 'altar', kind: 'table', x: 9.4, y: 4.75, w: 5.2, h: 0.95, solid: true },
      { id: 'incense', kind: 'incense', x: 11.6, y: 4.8, w: 0.8, h: 0.8, label: '향로' },
      { id: 'p1', kind: 'pillar', x: 2.6, y: 2.4, w: 0.8, h: 0.8, solid: true },
      { id: 'p2', kind: 'pillar', x: 20.6, y: 2.4, w: 0.8, h: 0.8, solid: true },
      { id: 'p3', kind: 'pillar', x: 2.6, y: 10.8, w: 0.8, h: 0.8, solid: true },
      { id: 'p4', kind: 'pillar', x: 20.6, y: 10.8, w: 0.8, h: 0.8, solid: true },
      { id: 'l1', kind: 'lotus', x: 5, y: 3.2, w: 0.8, h: 0.8, variant: '#f2a3b5' },
      { id: 'l2', kind: 'lotus', x: 18.2, y: 3.2, w: 0.8, h: 0.8, variant: '#f6d27a' },
      { id: 'l3', kind: 'lotus', x: 5, y: 8.6, w: 0.8, h: 0.8, variant: '#f6d27a' },
      { id: 'l4', kind: 'lotus', x: 18.2, y: 8.6, w: 0.8, h: 0.8, variant: '#f2a3b5' },
      ...cushions,
      { id: 'to-madang', kind: 'portal', x: 10.5, y: 14, w: 3, h: 1, to: 'madang', label: '앞마당' },
    ],
    bots: [
      { name: '정안 스님', hue: 30, monk: true, moktakAt: 'c-2-0' },
      { name: '연화 보살', hue: 340 },
    ],
    lines: ['나무아미타불…', '향 냄새가 참 좋네요', '잠시 쉬어가세요', '마음이 조용해지네요', '오늘도 무탈하시길'],
  },
  madang: {
    id: 'madang',
    name: '앞마당',
    hanja: '中庭',
    sub: '석탑과 범종각이 있는 절 마당',
    floor: 'madang',
    w: 24,
    h: 15,
    spawn: { x: 12, y: 11 },
    paths: [
      { x: 10.9, y: 0, w: 2.2, h: 15 },
      { x: 0, y: 6.8, w: 11, h: 1.5 },
    ],
    objects: [
      { id: 'to-maru', kind: 'portal', x: 10.5, y: 0, w: 3, h: 1, to: 'maru', label: '대웅전 마루' },
      { id: 'to-sup', kind: 'portal', x: 0, y: 6.5, w: 1, h: 2, to: 'sup', label: '숲길' },
      { id: 'pagoda', kind: 'pagoda', x: 11, y: 5.9, w: 2, h: 2, solid: true, label: '삼층석탑' },
      { id: 'pavilion', kind: 'pavilion', x: 16.4, y: 2.4, w: 5.2, h: 4.6 },
      { id: 'bp1', kind: 'pillar', x: 16.6, y: 2.6, w: 0.7, h: 0.7, solid: true },
      { id: 'bp2', kind: 'pillar', x: 20.7, y: 2.6, w: 0.7, h: 0.7, solid: true },
      { id: 'bp3', kind: 'pillar', x: 16.6, y: 6.1, w: 0.7, h: 0.7, solid: true },
      { id: 'bp4', kind: 'pillar', x: 20.7, y: 6.1, w: 0.7, h: 0.7, solid: true },
      { id: 'bell', kind: 'bell', x: 18.1, y: 3.6, w: 1.8, h: 1.9, solid: true, label: '범종' },
      { id: 'sl1', kind: 'lantern', x: 9.3, y: 2.4, w: 0.8, h: 0.8, solid: true },
      { id: 'sl2', kind: 'lantern', x: 13.9, y: 2.4, w: 0.8, h: 0.8, solid: true },
      pine('ck1', 3, 1.8, 1.8, 'cherry'),
      pine('ck2', 5.5, 11.2, 1.7, 'cherry'),
      pine('ck3', 19.6, 10.6, 1.9, 'cherry'),
      pine('pn1', 1.4, 11.2),
      pine('pn2', 6.8, 2.2, 1.3),
      pine('pn3', 22, 8.2),
      pine('pn4', 15.4, 12.3, 1.3),
      { id: 'st1', kind: 'stone', x: 7.4, y: 9.6, w: 0.9, h: 0.6, solid: true },
      { id: 'st2', kind: 'stone', x: 16, y: 9, w: 0.7, h: 0.5, solid: true },
    ],
    bots: [
      { name: '혜원 스님', hue: 30, monk: true },
      { name: '여행자 민아', hue: 200 },
      { name: '산책하는 할머니', hue: 100 },
    ],
    lines: ['벚꽃이 날리네요', '종소리 한 번 들어보세요', '안녕하세요 🙏', '석탑이 천 년이 넘었대요', '바람이 시원하네요'],
  },
  sup: {
    id: 'sup',
    name: '숲길',
    hanja: '松林',
    sub: '소나무 사이 연못이 있는 산책길',
    floor: 'sup',
    w: 24,
    h: 15,
    spawn: { x: 20, y: 7.5 },
    trail: [[24, 7.5], [20, 7.8], [17.5, 10], [13, 10.8], [8.5, 10.6], [5, 8.6], [2.5, 5], [1.5, 1]],
    objects: [
      { id: 'to-madang', kind: 'portal', x: 23, y: 6.5, w: 1, h: 2, to: 'madang', label: '앞마당' },
      { id: 'pond', kind: 'pond', x: 11.5, y: 3.8, w: 6.5, h: 4.2, solid: true, label: '연못' },
      { id: 'seat1', kind: 'cushion', x: 7.6, y: 11.6, w: 1.5, h: 1.1, variant: 'rock', label: '너럭바위' },
      { id: 'seat2', kind: 'cushion', x: 14.4, y: 8.6, w: 1.4, h: 1, variant: 'rock', label: '너럭바위' },
      pine('t1', 2, 10.5, 1.8), pine('t2', 4.5, 2.2, 1.6), pine('t3', 7.5, 4.6, 1.7), pine('t4', 9.6, 1.2),
      pine('t5', 19.6, 2.2, 1.9), pine('t6', 21.2, 11.6, 1.7), pine('t7', 16.6, 12.6, 1.5), pine('t8', 11, 12.9, 1.4),
      pine('t9', 3.6, 13, 1.3), pine('t10', 22.2, 4.2, 1.2), pine('t11', 0.8, 4.2, 1.2), pine('t12', 14.8, 0.6, 1.3),
      { id: 's1', kind: 'stone', x: 10.3, y: 7.8, w: 0.9, h: 0.6, solid: true },
      { id: 's2', kind: 'stone', x: 18.4, y: 4.6, w: 0.8, h: 0.6, solid: true },
      { id: 's3', kind: 'stone', x: 6, y: 7.2, w: 0.6, h: 0.45, solid: true },
    ],
    bots: [{ name: '산책자 준', hue: 160 }],
    lines: ['새소리가 들려요', '연못에 잉어가 있네요', '여기 앉아 쉬기 좋아요', '솔향이 좋네요'],
  },
};

export const ROOM_ORDER = ['maru', 'madang', 'sup'];

export const getRoom = (id: string): Room => ROOMS[id] ?? ROOMS.maru;

export const center = (o: Obj) => ({ x: o.x + o.w / 2, y: o.y + o.h / 2 });

export const inside = (x: number, y: number, o: Obj) => x >= o.x && x <= o.x + o.w && y >= o.y && y <= o.y + o.h;

export function distToObj(x: number, y: number, o: Obj): number {
  const dx = Math.max(o.x - x, 0, x - (o.x + o.w));
  const dy = Math.max(o.y - y, 0, y - (o.y + o.h));
  return Math.hypot(dx, dy);
}

export const INTERACTIVE = new Set<ObjKind>(['cushion', 'bell', 'incense', 'pond']);
