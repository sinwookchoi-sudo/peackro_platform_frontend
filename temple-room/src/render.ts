import type { Avatar, Engine, View } from './engine';
import { center, INTERACTIVE, type Obj, type Room } from './rooms';
import { hashStr, mulberry32, pick } from './rng';

type C = CanvasRenderingContext2D;

const FLAT = new Set(['portal', 'pond', 'cushion', 'pavilion']);
const floorCache: { key: string; canvas: HTMLCanvasElement | null } = { key: '', canvas: null };

export function computeView(room: Room, cw: number, ch: number, fx: number, fy: number): View {
  const pad = 12;
  const fit = Math.min((cw - pad * 2) / room.w, (ch - pad * 2) / room.h);
  const MIN = 30; // 작은 화면에서는 확대하고 카메라가 나를 따라온다.
  if (fit >= MIN) return { s: fit, ox: (cw - room.w * fit) / 2, oy: (ch - room.h * fit) / 2 };
  const s = MIN;
  const axis = (view: number, size: number, f: number) =>
    size * s <= view ? (view - size * s) / 2 : Math.min(0, Math.max(view - size * s, view / 2 - f * s));
  return { s, ox: axis(cw, room.w, fx), oy: axis(ch, room.h, fy) };
}

// ── 바닥 (정적, 캐시) ─────────────────────────────────────────

function getFloor(room: Room, s: number, dpr: number): HTMLCanvasElement {
  const px = Math.round(s * dpr);
  const key = `${room.id}:${px}`;
  if (floorCache.key === key && floorCache.canvas) return floorCache.canvas;
  const cv = document.createElement('canvas');
  cv.width = room.w * px;
  cv.height = room.h * px;
  const c = cv.getContext('2d')!;
  c.scale(px, px);
  const r = mulberry32(hashStr(room.id));
  if (room.floor === 'maru') paintMaru(c, room, r);
  else if (room.floor === 'madang') paintMadang(c, room, r);
  else paintSup(c, room, r);
  floorCache.key = key;
  floorCache.canvas = cv;
  return cv;
}

function paintMaru(c: C, room: Room, r: () => number) {
  const { w, h } = room;
  c.fillStyle = '#b48552';
  c.fillRect(0, 0, w, h);
  // 마루 널판
  const ph = 0.55;
  for (let y = 2; y < h - 0.9; y += ph) {
    c.fillStyle = `hsl(28 ${36 + r() * 10}% ${42 + r() * 9}%)`;
    c.fillRect(0, y, w, ph);
    c.strokeStyle = 'rgba(70,40,18,.45)';
    c.lineWidth = 0.03;
    c.beginPath();
    c.moveTo(0, y);
    c.lineTo(w, y);
    c.stroke();
    let x = -r() * 3;
    while (x < w) {
      x += 2.2 + r() * 2.8;
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x, y + ph);
      c.stroke();
    }
    c.strokeStyle = 'rgba(255,230,190,.08)';
    c.lineWidth = 0.015;
    for (let k = 0; k < 4; k++) {
      const gy = y + 0.08 + r() * (ph - 0.16);
      const gx = r() * w;
      c.beginPath();
      c.moveTo(gx, gy);
      c.quadraticCurveTo(gx + 1, gy + (r() - 0.5) * 0.1, gx + 2 + r() * 2, gy);
      c.stroke();
    }
  }
  // 뒷벽: 단청 + 창호
  c.fillStyle = '#2f6b5a';
  c.fillRect(0, 0, w, 0.42);
  for (let x = 0; x < w; x += 0.8) {
    c.fillStyle = '#b5392c';
    c.fillRect(x + 0.1, 0.08, 0.25, 0.26);
    c.fillStyle = '#2b4f8c';
    c.fillRect(x + 0.42, 0.12, 0.18, 0.18);
    c.fillStyle = '#e9d9a6';
    c.fillRect(x + 0.66, 0.16, 0.08, 0.1);
  }
  c.fillStyle = '#6e2b20';
  c.fillRect(0, 0.42, w, 1.46);
  for (let x = 0.2; x < w - 0.2; x += 2) {
    c.fillStyle = '#efe6cf';
    c.fillRect(x + 0.1, 0.52, 1.8, 1.26);
    c.strokeStyle = '#7a3324';
    c.lineWidth = 0.035;
    for (let gx = x + 0.1; gx <= x + 1.9; gx += 0.3) {
      c.beginPath();
      c.moveTo(gx, 0.52);
      c.lineTo(gx, 1.78);
      c.stroke();
    }
    for (let gy = 0.52; gy <= 1.78; gy += 0.21) {
      c.beginPath();
      c.moveTo(x + 0.1, gy);
      c.lineTo(x + 1.9, gy);
      c.stroke();
    }
  }
  c.fillStyle = '#3e2314';
  c.fillRect(0, 1.86, w, 0.16);
  // 아래 돌계단
  for (let i = 0; i < 2; i++) {
    c.fillStyle = i ? '#8e8a82' : '#a29d93';
    c.fillRect(0, h - 0.9 + i * 0.45, w, 0.45);
    c.strokeStyle = 'rgba(0,0,0,.18)';
    c.lineWidth = 0.03;
    for (let x = r() * 1.5; x < w; x += 1.2 + r()) {
      c.beginPath();
      c.moveTo(x, h - 0.9 + i * 0.45);
      c.lineTo(x, h - 0.45 + i * 0.45);
      c.stroke();
    }
  }
}

function paintMadang(c: C, room: Room, r: () => number) {
  const { w, h } = room;
  c.fillStyle = '#d6c4a0';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 3200; i++) {
    c.fillStyle = pick(['#c6b089', '#e5d7b6', '#b9a37e', '#d0bd97'], r);
    const s = 0.025 + r() * 0.05;
    c.fillRect(r() * w, r() * h, s, s);
  }
  // 석탑 둘레 갈퀴 무늬
  c.strokeStyle = 'rgba(120,95,60,.28)';
  c.lineWidth = 0.035;
  for (let k = 1; k <= 5; k++) {
    const pad = 0.35 * k + 0.4;
    c.beginPath();
    c.roundRect(11 - pad, 5.9 - pad, 2 + pad * 2, 2 + pad * 2, pad);
    c.stroke();
  }
  for (const p of room.paths ?? []) {
    c.fillStyle = 'rgba(150,135,110,.35)';
    c.fillRect(p.x, p.y, p.w, p.h);
    const vertical = p.h > p.w;
    const len = vertical ? p.h : p.w;
    for (let t = 0; t < len; t += 0.72) {
      const sx = vertical ? p.x + 0.12 : p.x + t + 0.06;
      const sy = vertical ? p.y + t + 0.06 : p.y + 0.12;
      c.fillStyle = `hsl(40 6% ${58 + r() * 10}%)`;
      c.beginPath();
      c.roundRect(sx, sy, vertical ? p.w - 0.24 : 0.62, vertical ? 0.62 : p.h - 0.24, 0.08);
      c.fill();
      c.strokeStyle = 'rgba(60,50,40,.25)';
      c.lineWidth = 0.025;
      c.stroke();
    }
  }
  // 풀 무더기
  for (let i = 0; i < 70; i++) {
    const x = r() * w;
    const y = r() * h;
    if (x > 10.4 && x < 13.6) continue;
    c.fillStyle = pick(['rgba(110,140,80,.45)', 'rgba(90,120,70,.4)'], r);
    c.beginPath();
    c.ellipse(x, y, 0.2 + r() * 0.3, 0.1 + r() * 0.15, 0, 0, Math.PI * 2);
    c.fill();
  }
}

function paintSup(c: C, room: Room, r: () => number) {
  const { w, h } = room;
  c.fillStyle = '#3d5637';
  c.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) {
    c.fillStyle = pick(['rgba(80,110,68,.5)', 'rgba(48,72,42,.55)', 'rgba(96,124,74,.4)'], r);
    c.beginPath();
    c.arc(r() * w, r() * h, 0.15 + r() * 0.6, 0, Math.PI * 2);
    c.fill();
  }
  const trail = room.trail ?? [];
  for (const [col, rad] of [['#6f5d40', 0.85], ['#8c7653', 0.7]] as const) {
    c.strokeStyle = col;
    c.lineWidth = rad * 2;
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.beginPath();
    trail.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  // 솔잎
  c.lineWidth = 0.02;
  for (let i = 0; i < 900; i++) {
    const x = r() * w;
    const y = r() * h;
    const a = r() * Math.PI;
    c.strokeStyle = pick(['rgba(160,120,60,.5)', 'rgba(120,90,50,.5)', 'rgba(140,160,90,.4)'], r);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * 0.15, y + Math.sin(a) * 0.15);
    c.stroke();
  }
}

// ── 물체 ─────────────────────────────────────────

function ellipse(c: C, x: number, y: number, rx: number, ry: number, fill: string | CanvasGradient) {
  c.fillStyle = fill;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  c.fill();
}

function drawObj(c: C, o: Obj, eng: Engine, t: number) {
  const { x: cx, y: cy } = center(o);
  switch (o.kind) {
    case 'pillar': {
      c.fillStyle = '#9d988d';
      c.fillRect(o.x - 0.08, o.y - 0.08, o.w + 0.16, o.h + 0.16);
      ellipse(c, cx + 0.06, cy + 0.08, o.w * 0.42, o.w * 0.42, 'rgba(0,0,0,.25)');
      const g = c.createRadialGradient(cx - 0.12, cy - 0.12, 0.05, cx, cy, o.w * 0.45);
      g.addColorStop(0, '#b0533c');
      g.addColorStop(1, '#6e2a1d');
      ellipse(c, cx, cy, o.w * 0.4, o.w * 0.4, g);
      break;
    }
    case 'cushion': {
      if (o.variant === 'rock') {
        ellipse(c, cx + 0.08, cy + 0.1, o.w / 2, o.h / 2, 'rgba(0,0,0,.25)');
        ellipse(c, cx, cy, o.w / 2, o.h / 2, '#8b908b');
        ellipse(c, cx - 0.1, cy - 0.08, o.w / 2.6, o.h / 3, '#a4a9a3');
        break;
      }
      c.fillStyle = 'rgba(0,0,0,.2)';
      c.beginPath();
      c.roundRect(o.x + 0.06, o.y + 0.08, o.w, o.h, 0.22);
      c.fill();
      c.fillStyle = '#a2382e';
      c.beginPath();
      c.roundRect(o.x, o.y, o.w, o.h, 0.22);
      c.fill();
      c.strokeStyle = '#d7a44c';
      c.lineWidth = 0.05;
      c.beginPath();
      c.roundRect(o.x + 0.12, o.y + 0.12, o.w - 0.24, o.h - 0.24, 0.14);
      c.stroke();
      ellipse(c, cx, cy, 0.07, 0.07, '#d7a44c');
      break;
    }
    case 'buddha': {
      const g = c.createRadialGradient(cx, o.y + 1.1, 0.2, cx, o.y + 1.1, 1.75);
      g.addColorStop(0, 'rgba(255,215,120,.9)');
      g.addColorStop(0.6, 'rgba(230,170,70,.45)');
      g.addColorStop(1, 'rgba(230,170,70,0)');
      ellipse(c, cx, o.y + 1.1, 1.75, 1.75, g);
      // 연화대
      for (let i = -3; i <= 3; i++) ellipse(c, cx + i * 0.42, o.y + o.h - 0.3, 0.3, 0.22, i % 2 ? '#d98fa0' : '#e9a9b7');
      ellipse(c, cx, o.y + o.h - 0.45, 1.5, 0.3, '#b7863a');
      const body = c.createLinearGradient(cx - 1, 0, cx + 1, 0);
      body.addColorStop(0, '#a57a2c');
      body.addColorStop(0.45, '#f0cd6e');
      body.addColorStop(1, '#a57a2c');
      c.fillStyle = body;
      c.beginPath();
      c.moveTo(cx - 1.3, o.y + o.h - 0.45);
      c.quadraticCurveTo(cx - 1.25, o.y + 1.4, cx - 0.5, o.y + 1.25);
      c.lineTo(cx + 0.5, o.y + 1.25);
      c.quadraticCurveTo(cx + 1.25, o.y + 1.4, cx + 1.3, o.y + o.h - 0.45);
      c.closePath();
      c.fill();
      ellipse(c, cx, o.y + o.h - 0.85, 0.32, 0.16, '#c99d45'); // 선정인
      ellipse(c, cx, o.y + 0.9, 0.42, 0.46, body);
      ellipse(c, cx, o.y + 0.42, 0.2, 0.16, '#7d5a20');
      c.strokeStyle = 'rgba(90,60,20,.7)';
      c.lineWidth = 0.035;
      c.beginPath();
      c.arc(cx - 0.14, o.y + 0.92, 0.07, 0.2, Math.PI - 0.2);
      c.moveTo(cx + 0.21, o.y + 0.94);
      c.arc(cx + 0.14, o.y + 0.92, 0.07, 0.2, Math.PI - 0.2);
      c.stroke();
      break;
    }
    case 'table': {
      c.fillStyle = 'rgba(0,0,0,.25)';
      c.fillRect(o.x + 0.08, o.y + 0.12, o.w, o.h);
      c.fillStyle = '#3c2016';
      c.fillRect(o.x, o.y, o.w, o.h);
      c.strokeStyle = '#c99a45';
      c.lineWidth = 0.04;
      c.strokeRect(o.x + 0.08, o.y + 0.08, o.w - 0.16, o.h - 0.16);
      for (const fx of [o.x + 0.6, o.x + o.w - 0.6]) {
        ellipse(c, fx, cy, 0.32, 0.2, '#d8d1c2');
        ellipse(c, fx - 0.1, cy - 0.03, 0.11, 0.11, '#d9542f');
        ellipse(c, fx + 0.1, cy - 0.03, 0.11, 0.11, '#e8932f');
        ellipse(c, fx, cy - 0.12, 0.1, 0.1, '#c94a2a');
      }
      for (const fx of [o.x + 1.5, o.x + o.w - 1.5]) {
        c.fillStyle = '#f4eee0';
        c.fillRect(fx - 0.06, cy - 0.35, 0.12, 0.4);
        const fl = 0.08 + Math.sin(t * 13 + fx) * 0.015;
        ellipse(c, fx, cy - 0.43, 0.045, fl, '#ffcc66');
      }
      break;
    }
    case 'incense': {
      ellipse(c, cx, cy + 0.05, 0.34, 0.22, '#5d4526');
      ellipse(c, cx, cy, 0.3, 0.18, '#8a6a3a');
      ellipse(c, cx, cy - 0.02, 0.22, 0.11, '#3c3026');
      const lit = (eng.lit.get(o.id) ?? 0) > eng.now;
      c.strokeStyle = '#7a4a2b';
      c.lineWidth = 0.03;
      for (const dx of [-0.08, 0, 0.08]) {
        c.beginPath();
        c.moveTo(cx + dx, cy - 0.02);
        c.lineTo(cx + dx * 1.4, cy - 0.5);
        c.stroke();
        if (lit) ellipse(c, cx + dx * 1.4, cy - 0.5, 0.035, 0.035, '#ff7a3a');
      }
      break;
    }
    case 'lotus': {
      c.strokeStyle = 'rgba(60,30,20,.4)';
      c.lineWidth = 0.02;
      c.beginPath();
      c.moveTo(cx, 2);
      c.lineTo(cx, cy - 0.35);
      c.stroke();
      const sway = Math.sin(t * 0.8 + cx) * 0.03;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + sway;
        ellipse(c, cx + Math.cos(a) * 0.18, cy + Math.sin(a) * 0.14, 0.2, 0.16, o.variant ?? '#f2a3b5');
      }
      ellipse(c, cx, cy, 0.17, 0.15, '#fff3d6');
      break;
    }
    case 'pagoda': {
      ellipse(c, cx + 0.2, o.y + o.h, 1.3, 0.4, 'rgba(0,0,0,.25)');
      let y = o.y + o.h;
      const tiers = [2.1, 1.7, 1.35, 1.05];
      tiers.forEach((tw, i) => {
        const bh = i === 0 ? 0.5 : 0.42;
        c.fillStyle = i === 0 ? '#9a958b' : '#aaa59a';
        c.fillRect(cx - tw / 2 + 0.15, y - bh, tw - 0.3, bh);
        y -= bh;
        c.fillStyle = '#7f7a70';
        c.beginPath();
        c.moveTo(cx - tw / 2 - 0.12, y + 0.02);
        c.quadraticCurveTo(cx, y - 0.16, cx + tw / 2 + 0.12, y + 0.02);
        c.lineTo(cx + tw / 2 - 0.05, y - 0.14);
        c.lineTo(cx - tw / 2 + 0.05, y - 0.14);
        c.closePath();
        c.fill();
        y -= 0.14;
      });
      c.fillStyle = '#6f6a60';
      c.fillRect(cx - 0.05, y - 0.7, 0.1, 0.7);
      ellipse(c, cx, y - 0.25, 0.12, 0.08, '#6f6a60');
      ellipse(c, cx, y - 0.5, 0.1, 0.07, '#6f6a60');
      break;
    }
    case 'pavilion': {
      c.fillStyle = 'rgba(0,0,0,.18)';
      c.fillRect(o.x + 0.15, o.y + 0.2, o.w, o.h);
      c.fillStyle = '#a7a196';
      c.fillRect(o.x, o.y, o.w, o.h);
      c.strokeStyle = 'rgba(70,60,50,.35)';
      c.lineWidth = 0.03;
      for (let x = o.x + 0.65; x < o.x + o.w; x += 0.65) {
        c.beginPath();
        c.moveTo(x, o.y);
        c.lineTo(x, o.y + o.h);
        c.stroke();
      }
      c.strokeRect(o.x, o.y, o.w, o.h);
      break;
    }
    case 'bell': {
      const since = t - eng.bellStruck;
      const swing = since < 4 ? Math.sin(since * 6) * Math.exp(-since * 1.1) * 0.06 : 0;
      // 들보
      c.fillStyle = '#5b311c';
      c.fillRect(o.x - 1.7, o.y - 0.2, o.w + 3.4, 0.22);
      c.save();
      c.translate(cx, o.y);
      c.rotate(swing);
      const g = c.createLinearGradient(-0.9, 0, 0.9, 0);
      g.addColorStop(0, '#4d3a1f');
      g.addColorStop(0.4, '#9b7a3e');
      g.addColorStop(1, '#3d2e17');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(-0.45, 0.1);
      c.quadraticCurveTo(-0.55, 0.05, -0.62, 0.6);
      c.lineTo(-0.82, o.h);
      c.lineTo(0.82, o.h);
      c.lineTo(0.62, 0.6);
      c.quadraticCurveTo(0.55, 0.05, 0.45, 0.1);
      c.closePath();
      c.fill();
      c.strokeStyle = 'rgba(230,200,130,.45)';
      c.lineWidth = 0.04;
      for (const by of [0.45, o.h - 0.25]) {
        c.beginPath();
        c.moveTo(-0.7, by);
        c.lineTo(0.7, by);
        c.stroke();
      }
      ellipse(c, 0, o.h * 0.62, 0.14, 0.14, '#c9a35a'); // 당좌
      c.restore();
      // 당목
      const hit = since < 0.25 ? 1 - since / 0.25 : 0;
      const lx = o.x - 1.45 + hit * 0.35;
      c.strokeStyle = 'rgba(40,25,15,.6)';
      c.lineWidth = 0.025;
      c.beginPath();
      c.moveTo(lx + 0.2, o.y);
      c.lineTo(lx + 0.2, o.y + 1.1);
      c.moveTo(lx + 0.95, o.y);
      c.lineTo(lx + 0.95, o.y + 1.1);
      c.stroke();
      c.fillStyle = '#7b5530';
      c.beginPath();
      c.roundRect(lx, o.y + 1.05, 1.2, 0.26, 0.13);
      c.fill();
      break;
    }
    case 'tree': {
      const cherry = o.variant === 'cherry';
      const sway = Math.sin(t * 0.9 + cx * 1.7) * 0.04;
      const R = o.w * 0.7;
      ellipse(c, cx + 0.35, cy + 0.35, R * 0.9, R * 0.5, 'rgba(0,0,0,.22)');
      c.fillStyle = '#5a3e28';
      c.fillRect(cx - 0.09, cy - 0.3, 0.18, 0.6);
      const cols = cherry ? ['#d98ea3', '#eeb1c2', '#fad7e1'] : ['#20392a', '#2c4f35', '#3d6a44'];
      const ty = cy - 0.55;
      ellipse(c, cx + sway, ty, R, R * 0.85, cols[0]);
      ellipse(c, cx - R * 0.15 + sway * 1.3, ty - R * 0.15, R * 0.72, R * 0.6, cols[1]);
      ellipse(c, cx - R * 0.3 + sway * 1.6, ty - R * 0.32, R * 0.36, R * 0.3, cols[2]);
      break;
    }
    case 'lantern': {
      ellipse(c, cx + 0.12, cy + 0.3, 0.45, 0.2, 'rgba(0,0,0,.25)');
      c.fillStyle = '#8f8a80';
      c.fillRect(cx - 0.12, cy - 0.3, 0.24, 0.6);
      c.fillRect(cx - 0.32, cy + 0.2, 0.64, 0.14);
      c.fillStyle = '#a49f94';
      c.fillRect(cx - 0.3, cy - 0.85, 0.6, 0.55);
      c.fillStyle = `rgba(255,200,110,${0.5 + eng.isNight() * 0.5})`;
      c.fillRect(cx - 0.13, cy - 0.72, 0.26, 0.28);
      c.fillStyle = '#7c776d';
      c.beginPath();
      c.moveTo(cx - 0.46, cy - 0.82);
      c.lineTo(cx, cy - 1.15);
      c.lineTo(cx + 0.46, cy - 0.82);
      c.closePath();
      c.fill();
      break;
    }
    case 'stone': {
      ellipse(c, cx + 0.08, cy + 0.1, o.w / 2, o.h / 2, 'rgba(0,0,0,.25)');
      ellipse(c, cx, cy, o.w / 2, o.h / 2, '#7d837e');
      ellipse(c, cx - o.w * 0.12, cy - o.h * 0.15, o.w / 3.2, o.h / 3.5, '#9aa09b');
      break;
    }
    case 'pond': {
      c.fillStyle = '#5d5a50';
      c.beginPath();
      c.roundRect(o.x - 0.15, o.y - 0.15, o.w + 0.3, o.h + 0.3, 1.6);
      c.fill();
      const g = c.createLinearGradient(0, o.y, 0, o.y + o.h);
      g.addColorStop(0, '#2b5262');
      g.addColorStop(1, '#1d3b48');
      c.fillStyle = g;
      c.beginPath();
      c.roundRect(o.x, o.y, o.w, o.h, 1.5);
      c.fill();
      c.save();
      c.clip();
      // 잔잔한 물결
      c.strokeStyle = 'rgba(200,230,240,.12)';
      c.lineWidth = 0.03;
      for (let i = 0; i < 6; i++) {
        const yy = o.y + 0.5 + i * 0.6 + Math.sin(t * 0.6 + i) * 0.08;
        c.beginPath();
        c.moveTo(o.x + 0.5 + i * 0.3, yy);
        c.quadraticCurveTo(cx, yy + 0.1, o.x + o.w - 0.6, yy);
        c.stroke();
      }
      // 잉어
      for (let k = 0; k < 2; k++) {
        const a = t * (0.25 + k * 0.1) + k * 3;
        const fx = cx + Math.cos(a) * (1.8 - k * 0.6);
        const fy = cy + Math.sin(a) * (1.1 - k * 0.3);
        c.save();
        c.translate(fx, fy);
        c.rotate(a + Math.PI / 2);
        ellipse(c, 0, 0, 0.26, 0.09, k ? '#f2f0ea' : '#e8742f');
        ellipse(c, -0.26, 0, 0.08, 0.06, k ? '#f2f0ea' : '#e8742f');
        if (k) ellipse(c, 0.05, 0, 0.08, 0.05, '#e4502d');
        c.restore();
      }
      c.restore();
      for (const [lx, ly, lr] of [[o.x + 1.2, o.y + 1, 0.35], [o.x + 4.8, o.y + 3.1, 0.42], [o.x + 5.4, o.y + 1.1, 0.28], [o.x + 1.9, o.y + 3.2, 0.3]]) {
        c.fillStyle = '#4f8a45';
        c.beginPath();
        c.moveTo(lx, ly);
        c.arc(lx, ly, lr, 0.4, Math.PI * 2);
        c.closePath();
        c.fill();
      }
      ellipse(c, o.x + 4.8, o.y + 2.95, 0.16, 0.12, '#f7c6d3');
      break;
    }
    case 'portal': {
      const g = o.w > o.h ? c.createLinearGradient(0, o.y, 0, o.y + o.h) : c.createLinearGradient(o.x, 0, o.x + o.w, 0);
      const toEdge = o.y === 0 || o.x === 0;
      g.addColorStop(toEdge ? 1 : 0, 'rgba(255,236,190,0)');
      g.addColorStop(toEdge ? 0 : 1, `rgba(255,236,190,${0.32 + Math.sin(t * 2) * 0.08})`);
      c.fillStyle = g;
      c.fillRect(o.x, o.y, o.w, o.h);
      break;
    }
    default:
      break;
  }
}

// ── 사람 ─────────────────────────────────────────

function drawAvatar(c: C, a: Avatar, t: number, isMe: boolean, moktak: boolean) {
  const sit = !!a.sit;
  const bob = a.moving ? Math.abs(Math.sin(a.walk * 9)) * 0.06 : Math.sin(t * 1.6 + a.x) * 0.008;
  const x = a.x;
  const y = a.y;
  ellipse(c, x, y, sit ? 0.42 : 0.3, 0.13, 'rgba(0,0,0,.28)');
  if (isMe) {
    c.strokeStyle = 'rgba(255,220,140,.75)';
    c.lineWidth = 0.035;
    c.beginPath();
    c.ellipse(x, y, 0.46, 0.2, 0, 0, Math.PI * 2);
    c.stroke();
  }
  const robe = a.monk ? '#7f796c' : `hsl(${a.hue} 36% 46%)`;
  const robeDark = a.monk ? '#5f5a50' : `hsl(${a.hue} 38% 33%)`;
  let top: number;
  if (sit) {
    ellipse(c, x, y - 0.1, 0.4, 0.17, robeDark);
    top = y - 0.62;
    c.fillStyle = robe;
    c.beginPath();
    c.moveTo(x - 0.27, y - 0.1);
    c.quadraticCurveTo(x - 0.25, top + 0.05, x, top);
    c.quadraticCurveTo(x + 0.25, top + 0.05, x + 0.27, y - 0.1);
    c.closePath();
    c.fill();
    ellipse(c, x, y - 0.2, 0.12, 0.06, '#efcfae');
  } else {
    const step = a.moving ? Math.sin(a.walk * 9) * 0.08 : 0;
    ellipse(c, x - 0.09 + step, y - 0.02, 0.07, 0.04, '#2d2620');
    ellipse(c, x + 0.09 - step, y - 0.02, 0.07, 0.04, '#2d2620');
    top = y - 0.76 - bob;
    c.fillStyle = robe;
    c.beginPath();
    c.moveTo(x - 0.24, y - 0.04 - bob);
    c.lineTo(x - 0.16, top + 0.06);
    c.quadraticCurveTo(x, top - 0.02, x + 0.16, top + 0.06);
    c.lineTo(x + 0.24, y - 0.04 - bob);
    c.closePath();
    c.fill();
    c.fillStyle = robeDark;
    c.fillRect(x - 0.2, y - 0.38 - bob, 0.4, 0.05);
  }
  if (a.monk) {
    c.strokeStyle = '#a4552d';
    c.lineWidth = 0.08;
    c.beginPath();
    c.moveTo(x - 0.15 * a.dir, top + 0.08);
    c.lineTo(x + 0.2 * a.dir, top + 0.42);
    c.stroke();
  }
  const hy = top - 0.14;
  ellipse(c, x, hy, 0.17, 0.17, a.monk ? '#ecd2b6' : '#efcfae');
  if (!a.monk) {
    c.fillStyle = '#2b211c';
    c.beginPath();
    c.arc(x, hy - 0.01, 0.175, Math.PI * 1.05, Math.PI * 1.95);
    c.fill();
  }
  if (sit && !moktak) {
    // 눈 감고 좌선
    c.strokeStyle = '#4a3a30';
    c.lineWidth = 0.02;
    c.beginPath();
    c.moveTo(x - 0.09, hy + 0.02);
    c.lineTo(x - 0.03, hy + 0.02);
    c.moveTo(x + 0.03, hy + 0.02);
    c.lineTo(x + 0.09, hy + 0.02);
    c.stroke();
  } else {
    ellipse(c, x - 0.06 + a.dir * 0.04, hy + 0.01, 0.018, 0.022, '#2b211c');
    ellipse(c, x + 0.06 + a.dir * 0.04, hy + 0.01, 0.018, 0.022, '#2b211c');
  }
  if (moktak) {
    const hit = t - a.walk < 0.12;
    ellipse(c, x + 0.3, y - 0.3, 0.14, 0.11, '#a2652e');
    c.strokeStyle = '#6b4a2a';
    c.lineWidth = 0.035;
    c.beginPath();
    c.moveTo(x + 0.15, y - 0.45);
    c.lineTo(x + 0.3, hit ? y - 0.38 : y - 0.62);
    c.stroke();
  }
}

// ── 화면 공간 글자 ─────────────────────────────────────────

function wrap(text: string, max: number): string[] {
  const out: string[] = [];
  let line = '';
  for (const ch of text) {
    if (line.length >= max && ch === ' ') {
      out.push(line);
      line = '';
      continue;
    }
    line += ch;
    if (line.length >= max + 4) {
      out.push(line);
      line = '';
    }
  }
  if (line) out.push(line);
  return out.slice(0, 4);
}

function pill(c: C, text: string, x: number, y: number, bg: string, fg: string, font: string) {
  c.font = font;
  const w = c.measureText(text).width + 12;
  c.fillStyle = bg;
  c.beginPath();
  c.roundRect(x - w / 2, y - 9, w, 18, 9);
  c.fill();
  c.fillStyle = fg;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText(text, x, y + 0.5);
}

// ── 메인 ─────────────────────────────────────────

export function renderScene(ctx: C, eng: Engine, cw: number, ch: number, dpr: number) {
  const room = eng.room;
  const v = computeView(room, cw, ch, eng.me.x, eng.me.y);
  eng.view = v;
  const t = eng.now;
  const night = eng.isNight();
  const S = (x: number) => v.ox + x * v.s;
  const SY = (y: number) => v.oy + y * v.s;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = '#16120f';
  ctx.fillRect(0, 0, cw, ch);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(getFloor(room, v.s, dpr), v.ox, v.oy, room.w * v.s, room.h * v.s);

  ctx.setTransform(dpr * v.s, 0, 0, dpr * v.s, dpr * v.ox, dpr * v.oy);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, room.w, room.h);
  ctx.clip();

  // 낮의 마루: 창호로 드는 햇살
  if (room.floor === 'maru' && night < 0.6) {
    ctx.globalAlpha = (1 - night) * 0.1;
    ctx.fillStyle = '#fff2c8';
    for (let x = 1; x < room.w; x += 4) {
      ctx.beginPath();
      ctx.moveTo(x, 2);
      ctx.lineTo(x + 1.8, 2);
      ctx.lineTo(x + 5.5, room.h - 1);
      ctx.lineTo(x + 3.7, room.h - 1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  for (const o of room.objects) if (FLAT.has(o.kind)) drawObj(ctx, o, eng, t);

  // 가까운 상호작용 대상 강조
  const near = eng.nearest();
  if (near && INTERACTIVE.has(near.kind)) {
    ctx.strokeStyle = `rgba(255,222,150,${0.55 + Math.sin(t * 4) * 0.25})`;
    ctx.lineWidth = 0.05;
    ctx.setLineDash([0.18, 0.12]);
    ctx.beginPath();
    ctx.roundRect(near.x - 0.12, near.y - 0.12, near.w + 0.24, near.h + 0.24, 0.3);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  if (eng.me.tx != null && eng.me.ty != null) {
    ctx.strokeStyle = 'rgba(255,235,190,.7)';
    ctx.lineWidth = 0.04;
    ctx.beginPath();
    ctx.ellipse(eng.me.tx, eng.me.ty, 0.25 + Math.sin(t * 6) * 0.04, 0.12, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // y 정렬 그리기
  const moktakIds = new Set(eng.bots.filter((b) => b.moktakAt).map((b) => b.id));
  const items: { y: number; draw: () => void }[] = [];
  for (const o of room.objects) if (!FLAT.has(o.kind)) items.push({ y: o.y + o.h, draw: () => drawObj(ctx, o, eng, t) });
  for (const a of eng.allAvatars()) items.push({ y: a.y, draw: () => drawAvatar(ctx, a, t, a === eng.me, moktakIds.has(a.id)) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // 입자
  for (const p of eng.particles) {
    if (p.life < 0) continue;
    const k = p.life / p.max;
    if (p.kind === 'smoke') {
      ellipse(ctx, p.x, p.y, p.size, p.size * 0.8, `rgba(225,225,230,${0.35 * (1 - k)})`);
    } else if (p.kind === 'petal' || p.kind === 'leaf') {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.min(1, (p.max - p.life) / 2);
      ellipse(ctx, 0, 0, p.size, p.size * 0.55, p.color ?? '#fff');
      ctx.restore();
      ctx.globalAlpha = 1;
    } else if (p.kind === 'mote') {
      ellipse(ctx, p.x, p.y, p.size, p.size, `rgba(255,240,200,${0.6 * Math.sin(k * Math.PI)})`);
    } else if (p.kind === 'ripple') {
      ctx.strokeStyle = `rgba(${p.color},${0.6 * (1 - k)})`;
      ctx.lineWidth = 0.05;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, 0.2 + k * (p.color?.startsWith('214') ? 6 : 1.4), (0.2 + k * (p.color?.startsWith('214') ? 6 : 1.4)) * 0.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // 밤: 어둠 + 불빛
  if (night > 0) {
    ctx.fillStyle = `rgba(10,16,38,${0.6 * night})`;
    ctx.fillRect(0, 0, room.w, room.h);
    ctx.globalCompositeOperation = 'lighter';
    const glow = (x: number, y: number, r: number, rgb: string, a: number) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${rgb},${a})`);
      g.addColorStop(1, `rgba(${rgb},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };
    const flick = 0.9 + Math.sin(t * 9) * 0.05 + Math.sin(t * 23) * 0.04;
    for (const o of room.objects) {
      const c = center(o);
      if (o.kind === 'lantern') glow(c.x, c.y - 0.6, 3, '255,170,80', 0.35 * night * flick);
      if (o.kind === 'lotus') glow(c.x, c.y, 1.8, o.variant === '#f6d27a' ? '255,200,110' : '255,140,170', 0.3 * night * flick);
      if (o.kind === 'buddha') glow(c.x, o.y + 1.2, 3.5, '255,200,120', 0.22 * night);
      if (o.kind === 'table')
        for (const fx of [o.x + 1.5, o.x + o.w - 1.5]) glow(fx, c.y - 0.4, 2.2, '255,180,90', 0.35 * night * flick);
      if (o.kind === 'incense' && (eng.lit.get(o.id) ?? 0) > eng.now) glow(c.x, c.y - 0.5, 0.8, '255,120,60', 0.4 * night);
    }
    for (const p of eng.particles)
      if (p.kind === 'firefly') glow(p.x, p.y, 0.45, '200,255,140', 0.6 * night * Math.max(0, Math.sin(t * 2.3 + p.rot * 7)) * Math.sin((p.life / p.max) * Math.PI));
    glow(eng.me.x, eng.me.y - 0.4, 2.2, '255,225,170', 0.12 * night);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();

  // ── 화면 공간: 이름표, 말풍선, 출입구 ─────────────────
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const uiFont = '600 12px "Gowun Dodum", system-ui, sans-serif';
  for (const o of room.objects) {
    if (o.kind !== 'portal') continue;
    const c = center(o);
    const arrow = o.y === 0 ? '↑' : o.x === 0 ? '←' : o.x + o.w >= room.w ? '→' : '↓';
    const px = S(c.x) + (o.x === 0 ? 34 : o.x + o.w >= room.w ? -34 : 0);
    const py = SY(c.y) + (o.y === 0 ? 14 : o.y + o.h >= room.h ? -4 : 0);
    pill(ctx, `${arrow} ${o.label}`, px, py, 'rgba(30,22,16,.72)', '#f4e3bd', uiFont);
  }
  for (const a of eng.allAvatars()) {
    const isMe = a === eng.me;
    const peer = eng.peers.has(a.id);
    const tagY = SY(a.y) + 14;
    pill(ctx, a.name, S(a.x), tagY, isMe ? 'rgba(120,70,20,.85)' : 'rgba(20,16,12,.6)', isMe ? '#ffe7b0' : peer ? '#d8f0ff' : '#efe6d6', '500 11px "Gowun Dodum", system-ui, sans-serif');
    const alpha = eng.bubbleAlpha(a);
    if (alpha <= 0 || !a.msg) continue;
    ctx.globalAlpha = alpha;
    ctx.font = '14px "Gowun Dodum", system-ui, sans-serif';
    const lines = wrap(a.msg, 16);
    const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 20;
    const bh = lines.length * 18 + 12;
    const bx = S(a.x) - bw / 2;
    const by = SY(a.y) - (a.sit ? 0.85 : 1.05) * v.s - bh - 10;
    ctx.fillStyle = '#fbf6ea';
    ctx.strokeStyle = 'rgba(60,40,20,.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 10);
    ctx.moveTo(S(a.x) - 6, by + bh);
    ctx.lineTo(S(a.x), by + bh + 8);
    ctx.lineTo(S(a.x) + 6, by + bh);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b2420';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    lines.forEach((l, i) => ctx.fillText(l, S(a.x), by + 7 + i * 18));
    ctx.globalAlpha = 1;
  }
}
