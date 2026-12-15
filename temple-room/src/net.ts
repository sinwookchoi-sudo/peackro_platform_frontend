// 같은 브라우저의 다른 탭끼리 BroadcastChannel 로 접속자를 공유한다.
// 채널 이름은 region·room·instance 로 나뉘므로 같은 주소를 연 탭끼리만 서로 보인다.
// 실제 서버를 붙일 때는 이 클래스만 WebSocket 구현으로 바꾸면 된다.

export interface WireAvatar {
  id: string;
  name: string;
  hue: number;
  x: number;
  y: number;
  dir: 1 | -1;
  moving: boolean;
  sit: string | null;
}

export type NetMsg =
  | { t: 'hello'; a: WireAvatar }
  | { t: 'state'; a: WireAvatar }
  | { t: 'chat'; id: string; name: string; text: string }
  | { t: 'event'; id: string; kind: 'bell' | 'incense' | 'pond'; obj: string; x?: number; y?: number }
  | { t: 'bye'; id: string };

export class Net {
  private ch: BroadcastChannel | null;

  constructor(key: string, onMsg: (m: NetMsg) => void) {
    this.ch = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(key);
    if (this.ch) this.ch.onmessage = (e: MessageEvent<NetMsg>) => onMsg(e.data);
  }

  send(m: NetMsg) {
    this.ch?.postMessage(m);
  }

  close() {
    this.ch?.close();
    this.ch = null;
  }
}
