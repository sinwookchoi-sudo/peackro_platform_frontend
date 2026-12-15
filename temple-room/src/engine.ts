import { center, distToObj, getRoom, inside, INTERACTIVE, type Obj, type Room } from './rooms';
import { Net, type NetMsg, type WireAvatar } from './net';
import { audio } from './audio';
import { hashStr, mulberry32, pick, rand } from './rng';

const SPEED = 3.6;
const BOT_SPEED = 1.4;
const RADIUS = 0.3;
const REACH = 1.1;
const BUBBLE_SECS = 6;
const INCENSE_SECS = 90;

export type TimeMode = 'auto' | 'day' | 'night';

export interface Avatar {
  id: string;
  name: string;
  hue: number;
  x: number;
  y: number;
  dir: 1 | -1;
  walk: number;
  moving: boolean;
  sit: string | null;
  monk?: boolean;
  msg?: string;
  msgAt?: number;
  tx?: number | null;
  ty?: number | null;
  seen: number;
}

interface Bot extends Avatar {
  mode: 'idle' | 'walk' | 'sit';
  until: number;
  speakAt: number;
  goal: string | null;
  moktakAt?: string;
  nextTok: number;
  toks: number;
}

export interface Particle {
  kind: 'smoke' | 'petal' | 'leaf' | 'firefly' | 'ripple' | 'mote';
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  size: number;
  rot: number;
  color?: string;
}

export interface ChatLine {
  id: number;
  who: string;
  text: string;
  kind: 'me' | 'peer' | 'bot' | 'system';
}

export interface UiState {
  roomId: string;
  instance: number;
  near: { label: string; verb: string } | null;
  sitting: boolean;
  sitSince: number;
  now: number;
  people: { name: string; kind: 'me' | 'peer' | 'bot' }[];
  log: ChatLine[];
}

export interface View {
  ox: number;
  oy: number;
  s: number;
}

export class Engine {
  room: Room;
  instance: number;
  readonly region: string;
  me: Avatar;
  peers = new Map<string, Avatar & { px: number; py: number }>();
  bots: Bot[] = [];
  particles: Particle[] = [];
  lit = new Map<string, number>();
  keys = new Set<string>();
  now = 0;
  timeMode: TimeMode = 'auto';
  view: View = { ox: 0, oy: 0, s: 40 };
  bellStruck = -10;

  onUi: (s: UiState) => void = () => {};
  onRoomChange: (roomId: string, instance: number) => void = () => {};

  private net: Net | null = null;
  private lastSent = -10;
  private lastUi = -10;
  private pending: string | null = null;
  private portalLock = true;
  private sitSince = 0;
  private log: ChatLine[] = [];
  private logId = 0;
  private ambientAcc = 0;

  constructor(opts: { roomId: string; instance: number; region: string; name: string; hue: number }) {
    this.region = opts.region;
    this.instance = opts.instance;
    this.room = getRoom(opts.roomId);
    this.me = {
      id: Math.random().toString(36).slice(2, 10),
      name: opts.name,
      hue: opts.hue,
      x: this.room.spawn.x,
      y: this.room.spawn.y,
      dir: 1,
      walk: 0,
      moving: false,
      sit: null,
      seen: 0,
    };
    this.join(this.room.id, null);
    window.addEventListener('pagehide', this.leave);
  }

  destroy() {
    this.leave();
    window.removeEventListener('pagehide', this.leave);
  }

  private leave = () => {
    this.net?.send({ t: 'bye', id: this.me.id });
    this.net?.close();
    this.net = null;
  };

  // ── 방 이동 ─────────────────────────────────────────

  join(roomId: string, from: string | null, instance = this.instance) {
    this.leave();
    this.instance = instance;
    this.room = getRoom(roomId);
    const back = from ? this.room.objects.find((o) => o.kind === 'portal' && o.to === from) : undefined;
    if (back) {
      const c = center(back);
      const dx = this.room.w / 2 - c.x;
      const dy = this.room.h / 2 - c.y;
      const d = Math.hypot(dx, dy) || 1;
      this.me.x = c.x + (dx / d) * 1.8;
      this.me.y = c.y + (dy / d) * 1.8;
    } else if (!from) {
      this.me.x = this.room.spawn.x;
      this.me.y = this.room.spawn.y;
    }
    this.me.sit = null;
    this.me.tx = this.me.ty = null;
    this.pending = null;
    this.portalLock = true;
    this.peers.clear();
    this.particles = [];
    this.lit.clear();
    this.bots = this.makeBots();
    this.net = new Net(`sansa:${this.region}:${this.room.id}:${this.instance}`, (m) => this.onNet(m));
    this.net.send({ t: 'hello', a: this.wire() });
    this.pushLog('system', '', `${this.room.name} · ${this.region.toUpperCase()} #${this.instance} 에 들어왔습니다`);
    this.onRoomChange(this.room.id, this.instance);
    this.emitUi(true);
  }

  setInstance(n: number) {
    this.join(this.room.id, null, Math.max(0, Math.min(9, n)));
  }

  private makeBots(): Bot[] {
    const r = mulberry32(hashStr(`${this.room.id}:${this.instance}`));
    // 인스턴스가 다르면 상주하는 사람 수도 조금씩 다르다.
    const specs = this.room.bots.filter((b, i) => i === 0 || b.moktakAt || r() > 0.25 * (this.instance % 3));
    return specs.map((spec, i) => {
      const seat = spec.moktakAt ? this.room.objects.find((o) => o.id === spec.moktakAt) : undefined;
      const p = seat ? center(seat) : this.freePoint(r);
      return {
        id: `bot-${this.room.id}-${i}`,
        name: spec.name,
        hue: spec.hue,
        monk: spec.monk,
        x: p.x,
        y: p.y,
        dir: 1,
        walk: 0,
        moving: false,
        sit: seat ? seat.id : null,
        seen: 0,
        mode: seat ? 'sit' : 'idle',
        until: this.now + (seat ? 1e9 : rand(1, 4)),
        speakAt: this.now + rand(4, 16),
        goal: null,
        moktakAt: spec.moktakAt,
        nextTok: this.now + rand(2, 4),
        toks: 0,
      } satisfies Bot;
    });
  }

  // ── 입력 ─────────────────────────────────────────

  clickScreen(sx: number, sy: number) {
    const { ox, oy, s } = this.view;
    const x = (sx - ox) / s;
    const y = (sy - oy) / s;
    if (x < 0 || y < 0 || x > this.room.w || y > this.room.h) return;
    const hit = this.room.objects.find((o) => INTERACTIVE.has(o.kind) && distToObj(x, y, o) < 0.25);
    if (hit) {
      if (distToObj(this.me.x, this.me.y, hit) <= REACH) return this.interact(hit);
      this.pending = hit.id;
      const c = center(hit);
      const solid = hit.solid;
      // 단단한 물체는 가장 가까운 앞쪽으로 걸어간다.
      this.me.tx = solid ? Math.max(hit.x - 0.4, Math.min(hit.x + hit.w + 0.4, this.me.x)) : c.x;
      this.me.ty = solid ? (this.me.y > c.y ? hit.y + hit.h + 0.45 : hit.y - 0.45) : c.y;
      return;
    }
    this.pending = null;
    this.me.tx = x;
    this.me.ty = y;
  }

  interactNear() {
    const o = this.nearest();
    if (o) this.interact(o);
  }

  say(raw: string) {
    const text = raw.trim().slice(0, 80);
    if (!text) return;
    this.me.msg = text;
    this.me.msgAt = this.now;
    this.pushLog('me', this.me.name, text);
    this.net?.send({ t: 'chat', id: this.me.id, name: this.me.name, text });
    this.emitUi(true);
  }

  // ── 상호작용 ─────────────────────────────────────────

  nearest(): Obj | null {
    let best: Obj | null = null;
    let bd = REACH;
    for (const o of this.room.objects) {
      if (!INTERACTIVE.has(o.kind)) continue;
      const d = distToObj(this.me.x, this.me.y, o);
      if (d <= bd) {
        bd = d;
        best = o;
      }
    }
    return best;
  }

  private verb(o: Obj): string {
    switch (o.kind) {
      case 'cushion':
        if (this.me.sit === o.id) return '일어나기';
        return this.occupied(o.id) ? '누가 앉아 있어요' : '앉아서 좌선하기';
      case 'bell':
        return '범종 치기';
      case 'incense':
        return (this.lit.get(o.id) ?? 0) > this.now ? '향이 타는 중' : '향 피우기';
      case 'pond':
        return '조약돌 던지기';
      default:
        return '';
    }
  }

  private occupied(id: string) {
    return this.bots.some((b) => b.sit === id || b.goal === id) || [...this.peers.values()].some((p) => p.sit === id);
  }

  private interact(o: Obj) {
    this.pending = null;
    this.me.tx = this.me.ty = null;
    const c = center(o);
    if (o.kind === 'cushion') {
      if (this.me.sit === o.id) {
        this.me.sit = null;
      } else if (!this.occupied(o.id)) {
        this.me.sit = o.id;
        this.me.x = c.x;
        this.me.y = c.y + 0.1;
        this.sitSince = this.now;
      }
      this.lastSent = -10;
    } else if (o.kind === 'bell') {
      if (this.now - this.bellStruck < 3) return;
      this.strikeBell(1);
      this.net?.send({ t: 'event', id: this.me.id, kind: 'bell', obj: o.id });
    } else if (o.kind === 'incense') {
      if ((this.lit.get(o.id) ?? 0) > this.now) return;
      this.lit.set(o.id, this.now + INCENSE_SECS);
      audio.chime(0.6);
      this.net?.send({ t: 'event', id: this.me.id, kind: 'incense', obj: o.id });
    } else if (o.kind === 'pond') {
      const x = rand(o.x + 0.8, o.x + o.w - 0.8);
      const y = rand(o.y + 0.6, o.y + o.h - 0.6);
      this.pondRipple(x, y);
      this.net?.send({ t: 'event', id: this.me.id, kind: 'pond', obj: o.id, x, y });
    }
    this.emitUi(true);
  }

  private strikeBell(vol: number) {
    this.bellStruck = this.now;
    audio.bell(vol);
    const bell = this.room.objects.find((o) => o.kind === 'bell');
    if (!bell) return;
    const c = center(bell);
    for (let i = 0; i < 4; i++)
      this.particles.push({ kind: 'ripple', x: c.x, y: c.y, vx: 0, vy: 0, life: -i * 0.45, max: 3.2, size: 0, rot: 0, color: '214,170,90' });
  }

  private pondRipple(x: number, y: number) {
    audio.chime(0.35);
    for (let i = 0; i < 3; i++)
      this.particles.push({ kind: 'ripple', x, y, vx: 0, vy: 0, life: -i * 0.3, max: 2.2, size: 0, rot: 0, color: '220,240,255' });
  }

  // ── 네트워크 ─────────────────────────────────────────

  private wire(): WireAvatar {
    const { id, name, hue, x, y, dir, moving, sit } = this.me;
    return { id, name, hue, x, y, dir, moving, sit };
  }

  private onNet(m: NetMsg) {
    if ('id' in m && m.id === this.me.id) return;
    switch (m.t) {
      case 'hello':
      case 'state': {
        const a = m.a;
        const prev = this.peers.get(a.id);
        if (!prev) {
          this.peers.set(a.id, { ...a, walk: 0, seen: this.now, px: a.x, py: a.y });
          if (m.t === 'hello') this.pushLog('system', '', `${a.name} 님이 들어왔습니다`);
        } else {
          Object.assign(prev, { name: a.name, hue: a.hue, dir: a.dir, moving: a.moving, sit: a.sit, px: a.x, py: a.y, seen: this.now });
        }
        if (m.t === 'hello') this.lastSent = -10; // 새로 온 사람에게 바로 내 위치를 알린다.
        break;
      }
      case 'chat': {
        const p = this.peers.get(m.id);
        if (p) {
          p.msg = m.text;
          p.msgAt = this.now;
        }
        this.pushLog('peer', m.name, m.text);
        break;
      }
      case 'event': {
        const p = this.peers.get(m.id);
        const vol = p ? this.falloff(p.x, p.y) : 0.6;
        if (m.kind === 'bell') this.strikeBell(Math.max(0.5, vol));
        if (m.kind === 'incense') {
          this.lit.set(m.obj, this.now + INCENSE_SECS);
          audio.chime(0.3 * vol);
        }
        if (m.kind === 'pond' && m.x != null && m.y != null) this.pondRipple(m.x, m.y);
        break;
      }
      case 'bye': {
        const p = this.peers.get(m.id);
        if (p) {
          this.peers.delete(m.id);
          this.pushLog('system', '', `${p.name} 님이 떠났습니다`);
        }
        break;
      }
    }
    this.emitUi(true);
  }

  private falloff(x: number, y: number) {
    return Math.max(0, 1 - Math.hypot(x - this.me.x, y - this.me.y) / 18);
  }

  // ── 시뮬레이션 ─────────────────────────────────────────

  free(x: number, y: number, r = RADIUS): boolean {
    const { w, h } = this.room;
    if (x < r || y < r || x > w - r || y > h - r) return false;
    for (const o of this.room.objects) {
      if (!o.solid) continue;
      if (x + r > o.x && x - r < o.x + o.w && y + r > o.y && y - r < o.y + o.h) return false;
    }
    return true;
  }

  private freePoint(r: () => number = Math.random) {
    for (let i = 0; i < 40; i++) {
      const x = 1 + r() * (this.room.w - 2);
      const y = 1 + r() * (this.room.h - 2);
      const inPortal = this.room.objects.some((o) => o.kind === 'portal' && distToObj(x, y, o) < 1.2);
      if (this.free(x, y, 0.5) && !inPortal) return { x, y };
    }
    return { ...this.room.spawn };
  }

  /** 한 축씩 움직여 벽을 따라 미끄러지게 한다. 움직였으면 true */
  private step(a: Avatar, dx: number, dy: number, dist: number): boolean {
    let moved = false;
    const nx = a.x + dx * dist;
    if (dx && this.free(nx, a.y)) {
      a.x = nx;
      moved = true;
    }
    const ny = a.y + dy * dist;
    if (dy && this.free(a.x, ny)) {
      a.y = ny;
      moved = true;
    }
    if (dx > 0.2) a.dir = 1;
    else if (dx < -0.2) a.dir = -1;
    return moved;
  }

  update(dt: number) {
    this.now += dt;
    this.updateMe(dt);
    this.updateBots(dt);
    for (const [id, p] of this.peers) {
      if (this.now - p.seen > 4) {
        this.peers.delete(id);
        continue;
      }
      const k = 1 - Math.pow(0.0005, dt);
      p.x += (p.px - p.x) * k;
      p.y += (p.py - p.y) * k;
      if (p.moving) p.walk += dt;
    }
    this.updateParticles(dt);
    if (this.now - this.lastSent > (this.me.moving ? 0.08 : 1)) {
      this.lastSent = this.now;
      this.net?.send({ t: 'state', a: this.wire() });
    }
    this.emitUi(false);
  }

  private updateMe(dt: number) {
    const me = this.me;
    const k = this.keys;
    let dx = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0);
    let dy = (k.has('arrowdown') || k.has('s') ? 1 : 0) - (k.has('arrowup') || k.has('w') ? 1 : 0);
    const keyed = dx !== 0 || dy !== 0;
    if (keyed) {
      me.tx = me.ty = null;
      this.pending = null;
    } else if (me.tx != null && me.ty != null) {
      const ddx = me.tx - me.x;
      const ddy = me.ty - me.y;
      const d = Math.hypot(ddx, ddy);
      if (d < 0.08) me.tx = me.ty = null;
      else {
        dx = ddx / d;
        dy = ddy / d;
      }
    }
    if (dx || dy) {
      if (me.sit) me.sit = null;
      const n = Math.hypot(dx, dy);
      const moved = this.step(me, dx / n, dy / n, SPEED * dt);
      if (!moved && !keyed) me.tx = me.ty = null;
      me.moving = moved;
      if (moved) me.walk += dt;
    } else me.moving = false;

    if (this.pending) {
      const o = this.room.objects.find((x) => x.id === this.pending);
      if (o && distToObj(me.x, me.y, o) <= (o.kind === 'cushion' ? 0.05 : REACH)) this.interact(o);
      else if (me.tx == null) {
        if (o && distToObj(me.x, me.y, o) <= REACH) this.interact(o);
        this.pending = null;
      }
    }

    const portal = this.room.objects.find((o) => o.kind === 'portal' && inside(me.x, me.y, o));
    if (!portal) this.portalLock = false;
    else if (!this.portalLock && portal.to) this.join(portal.to, this.room.id);
  }

  private updateBots(dt: number) {
    for (const b of this.bots) {
      if (b.msg && b.msgAt != null && this.now - b.msgAt > BUBBLE_SECS) b.msg = undefined;
      if (this.now > b.speakAt) {
        b.speakAt = this.now + rand(20, 50);
        b.msg = pick(this.room.lines);
        b.msgAt = this.now;
        this.pushLog('bot', b.name, b.msg);
      }
      if (b.moktakAt) {
        // 8번 치고 한참 쉬는 목탁 장단
        if (this.now > b.nextTok) {
          if (b.toks <= 0) b.toks = 8;
          audio.moktak(this.falloff(b.x, b.y) * 0.8);
          b.toks--;
          b.nextTok = this.now + (b.toks > 0 ? 0.62 : rand(9, 15));
          b.walk = this.now;
        }
        continue;
      }
      if (b.mode === 'sit') {
        if (this.now > b.until) {
          b.sit = null;
          b.mode = 'idle';
          b.until = this.now + rand(1, 3);
        }
        continue;
      }
      if (b.mode === 'idle') {
        b.moving = false;
        if (this.now < b.until) continue;
        const seats = this.room.objects.filter((o) => o.kind === 'cushion' && !this.occupied(o.id) && this.me.sit !== o.id);
        if (seats.length && Math.random() < 0.35) {
          const s = pick(seats);
          const c = center(s);
          b.goal = s.id;
          b.tx = c.x;
          b.ty = c.y + 0.1;
        } else {
          const p = this.freePoint();
          b.goal = null;
          b.tx = p.x;
          b.ty = p.y;
        }
        b.mode = 'walk';
        b.until = this.now + 25;
        continue;
      }
      // walk
      const ddx = (b.tx ?? b.x) - b.x;
      const ddy = (b.ty ?? b.y) - b.y;
      const d = Math.hypot(ddx, ddy);
      if (d < 0.1 || this.now > b.until) {
        b.moving = false;
        if (b.goal && d < 0.1) {
          b.sit = b.goal;
          b.mode = 'sit';
          b.until = this.now + rand(15, 40);
        } else {
          b.mode = 'idle';
          b.until = this.now + rand(2, 7);
        }
        b.goal = null;
        continue;
      }
      const moved = this.step(b, ddx / d, ddy / d, Math.min(d, BOT_SPEED * dt));
      b.moving = moved;
      if (moved) b.walk += dt;
      else {
        b.mode = 'idle';
        b.goal = null;
        b.until = this.now + rand(0.5, 2);
      }
    }
  }

  isNight(): number {
    if (this.timeMode === 'day') return 0;
    if (this.timeMode === 'night') return 1;
    const d = new Date();
    const h = d.getHours() + d.getMinutes() / 60;
    if (h >= 8 && h <= 17) return 0;
    if (h >= 20 || h <= 5) return 1;
    return h > 17 ? (h - 17) / 3 : (8 - h) / 3;
  }

  private updateParticles(dt: number) {
    const night = this.isNight();
    const { w, h } = this.room;
    this.ambientAcc += dt;
    while (this.ambientAcc > 0.1) {
      this.ambientAcc -= 0.1;
      if (this.room.floor === 'madang' && Math.random() < 0.16)
        this.particles.push({ kind: 'petal', x: rand(-2, w * 0.7), y: -0.5, vx: rand(0.5, 1.1), vy: rand(0.5, 0.9), life: 0, max: 18, size: rand(0.08, 0.13), rot: rand(0, 6), color: pick(['#f6c9d3', '#f3b4c4', '#fde6eb']) });
      if (this.room.floor === 'sup' && Math.random() < 0.06)
        this.particles.push({ kind: 'leaf', x: rand(0, w), y: -0.5, vx: rand(-0.3, 0.4), vy: rand(0.4, 0.7), life: 0, max: 25, size: rand(0.09, 0.14), rot: rand(0, 6), color: pick(['#c9a54a', '#8fa654', '#b86c3a']) });
      if (this.room.floor === 'maru' && night < 0.5 && Math.random() < 0.3)
        this.particles.push({ kind: 'mote', x: rand(2, w - 2), y: rand(2.5, h - 1), vx: rand(-0.05, 0.05), vy: rand(-0.08, -0.02), life: 0, max: rand(4, 8), size: rand(0.02, 0.05), rot: 0 });
      for (const [id, until] of this.lit) {
        if (until < this.now) continue;
        const o = this.room.objects.find((x) => x.id === id);
        if (o) {
          const c = center(o);
          this.particles.push({ kind: 'smoke', x: c.x + rand(-0.08, 0.08), y: c.y - 0.5, vx: rand(-0.05, 0.05), vy: rand(-0.45, -0.3), life: 0, max: rand(3.5, 5), size: 0.08, rot: rand(0, 6) });
        }
      }
    }
    if (this.room.floor === 'sup' && night > 0.4) {
      const flies = this.particles.filter((p) => p.kind === 'firefly').length;
      if (flies < 16) this.particles.push({ kind: 'firefly', x: rand(1, w - 1), y: rand(1, h - 1), vx: 0, vy: 0, life: 0, max: rand(8, 16), size: 0.06, rot: rand(0, 6) });
    }
    for (const p of this.particles) {
      p.life += dt;
      if (p.life < 0) continue;
      if (p.kind === 'smoke') {
        p.vx += Math.sin(this.now * 1.3 + p.rot) * 0.02;
        p.size += dt * 0.18;
      } else if (p.kind === 'petal' || p.kind === 'leaf') {
        p.rot += dt * 2;
        p.vx += Math.sin(this.now + p.rot) * dt * 0.3;
      } else if (p.kind === 'firefly') {
        p.vx = Math.sin(this.now * 0.7 + p.rot * 3) * 0.3;
        p.vy = Math.cos(this.now * 0.5 + p.rot * 5) * 0.25;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }
    this.particles = this.particles.filter((p) => p.life < p.max && p.y < this.room.h + 1 && p.x < this.room.w + 2);
  }

  // ── UI ─────────────────────────────────────────

  private pushLog(kind: ChatLine['kind'], who: string, text: string) {
    this.log.push({ id: ++this.logId, who, text, kind });
    if (this.log.length > 60) this.log.splice(0, this.log.length - 60);
  }

  private emitUi(force: boolean) {
    if (this.me.msg && this.me.msgAt != null && this.now - this.me.msgAt > BUBBLE_SECS) this.me.msg = undefined;
    for (const p of this.peers.values()) if (p.msg && p.msgAt != null && this.now - p.msgAt > BUBBLE_SECS) p.msg = undefined;
    if (!force && this.now - this.lastUi < 0.25) return;
    this.lastUi = this.now;
    const near = this.nearest();
    this.onUi({
      roomId: this.room.id,
      instance: this.instance,
      near: near ? { label: near.label ?? (near.kind === 'cushion' ? '방석' : ''), verb: this.verb(near) } : null,
      sitting: !!this.me.sit,
      sitSince: this.sitSince,
      now: this.now,
      people: [
        { name: this.me.name, kind: 'me' },
        ...[...this.peers.values()].map((p) => ({ name: p.name, kind: 'peer' as const })),
        ...this.bots.map((b) => ({ name: b.name, kind: 'bot' as const })),
      ],
      log: this.log.slice(-40),
    });
  }

  allAvatars(): Avatar[] {
    return [this.me, ...this.peers.values(), ...this.bots];
  }

  bubbleAlpha(a: Avatar): number {
    if (!a.msg || a.msgAt == null) return 0;
    const age = this.now - a.msgAt;
    return age > BUBBLE_SECS ? 0 : Math.min(1, (BUBBLE_SECS - age) / 0.8, age / 0.15);
  }
}
