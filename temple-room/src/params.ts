import { ROOMS } from './rooms';

export interface Params {
  room: string;
  instance: number;
  region: string;
}

export const REGIONS = ['apac', 'na', 'eu'] as const;

export function readParams(): Params {
  const q = new URLSearchParams(location.search);
  const room = q.get('room') ?? 'maru';
  const instance = Number.parseInt(q.get('instance') ?? '0', 10);
  const region = (q.get('region') ?? 'apac').toLowerCase();
  return {
    room: room in ROOMS ? room : 'maru',
    instance: Number.isFinite(instance) && instance >= 0 ? Math.min(instance, 9) : 0,
    region: (REGIONS as readonly string[]).includes(region) ? region : 'apac',
  };
}

export function writeParams(p: Params) {
  const q = new URLSearchParams(location.search);
  q.set('room', p.room);
  q.set('instance', String(p.instance));
  q.set('region', p.region);
  history.replaceState(null, '', `${location.pathname}?${q.toString()}`);
}
