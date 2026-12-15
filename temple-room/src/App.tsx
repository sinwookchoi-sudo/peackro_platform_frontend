import { useCallback, useEffect, useRef, useState } from 'react';
import { Engine, type TimeMode, type UiState } from './engine';
import { audio } from './audio';
import { getRoom, ROOM_ORDER, ROOMS } from './rooms';
import { readParams, writeParams, REGIONS, type Params } from './params';
import { Scene } from './Scene';

const NAME_KEY = 'sansa:name';
const HUE_KEY = 'sansa:hue';

function defaultName() {
  return localStorage.getItem(NAME_KEY) ?? `나그네 ${Math.floor(100 + Math.random() * 900)}`;
}

export default function App() {
  const [params, setParams] = useState<Params>(readParams);
  const [engine, setEngine] = useState<Engine | null>(null);

  useEffect(() => writeParams(params), [params]);

  const enter = (name: string, hue: number) => {
    localStorage.setItem(NAME_KEY, name);
    localStorage.setItem(HUE_KEY, String(hue));
    audio.setEnabled(true); // 입장 버튼 클릭이 오디오 잠금을 풀어준다.
    const eng = new Engine({ roomId: params.room, instance: params.instance, region: params.region, name, hue });
    eng.onRoomChange = (room, instance) => setParams((p) => ({ ...p, room, instance }));
    setEngine(eng);
  };

  useEffect(() => () => engine?.destroy(), [engine]);

  if (!engine) return <Gate params={params} onRegion={(region) => setParams((p) => ({ ...p, region }))} onEnter={enter} />;
  return <World engine={engine} params={params} />;
}

// ── 입장 화면 ─────────────────────────────────────────

function Gate({ params, onRegion, onEnter }: { params: Params; onRegion: (r: string) => void; onEnter: (name: string, hue: number) => void }) {
  const room = getRoom(params.room);
  const [name, setName] = useState(defaultName);
  const [hue, setHue] = useState(() => Number(localStorage.getItem(HUE_KEY) ?? Math.floor(Math.random() * 360)));
  const hues = [8, 32, 95, 150, 200, 235, 280, 330];
  return (
    <div className="gate">
      <div className="gate-mist" />
      <form
        className="gate-card"
        onSubmit={(e) => {
          e.preventDefault();
          onEnter(name.trim().slice(0, 16) || defaultName(), hue);
        }}
      >
        <div className="gate-hanja">{room.hanja}</div>
        <h1>{room.name}</h1>
        <p className="gate-sub">{room.sub}</p>
        <div className="gate-meta">
          {REGIONS.map((r) => (
            <button type="button" key={r} className={r === params.region ? 'on' : ''} onClick={() => onRegion(r)}>
              {r.toUpperCase()}
            </button>
          ))}
          <span>· 인스턴스 #{params.instance}</span>
        </div>
        <label className="gate-field">
          <span>이름</span>
          <input value={name} maxLength={16} onChange={(e) => setName(e.target.value)} autoFocus />
        </label>
        <div className="gate-hues">
          {hues.map((h) => (
            <button type="button" key={h} aria-label={`옷 색 ${h}`} className={h === hue ? 'on' : ''} style={{ background: `hsl(${h} 36% 46%)` }} onClick={() => setHue(h)} />
          ))}
        </div>
        <button className="gate-enter" type="submit">
          일주문 들어서기
        </button>
        <p className="gate-hint">소리가 납니다 · 같은 주소를 다른 탭에서 열면 함께 걸을 수 있어요</p>
      </form>
    </div>
  );
}

// ── 월드 + HUD ─────────────────────────────────────────

function World({ engine, params }: { engine: Engine; params: Params }) {
  const [ui, setUi] = useState<UiState | null>(null);
  const [sound, setSound] = useState(audio.enabled);
  const [time, setTime] = useState<TimeMode>('auto');
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [showPeople, setShowPeople] = useState(false);
  const chatRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    engine.onUi = setUi;
    return () => {
      engine.onUi = () => {};
    };
  }, [engine]);

  const lastLog = ui ? ui.log[ui.log.length - 1]?.id : undefined;
  useEffect(() => {
    logRef.current?.scrollTo({ top: logRef.current.scrollHeight });
  }, [lastLog]);

  const focusChat = useCallback(() => chatRef.current?.focus(), []);
  const room = getRoom(params.room);
  const others = ui?.people.filter((p) => p.kind !== 'me') ?? [];
  const realPeers = others.filter((p) => p.kind === 'peer').length;

  const share = async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* 클립보드 권한이 없으면 조용히 넘어간다 */
    }
  };

  return (
    <div className="world">
      <Scene engine={engine} onEnterChat={focusChat} />

      <header className="hud-title">
        <div className="hanja">{room.hanja}</div>
        <div>
          <h1>{room.name}</h1>
          <div className="chips">
            <span className="chip">{params.region.toUpperCase()}</span>
            <span className="chip">
              <button aria-label="이전 인스턴스" onClick={() => engine.setInstance(params.instance - 1)} disabled={params.instance === 0}>
                ‹
              </button>
              #{params.instance}
              <button aria-label="다음 인스턴스" onClick={() => engine.setInstance(params.instance + 1)} disabled={params.instance === 9}>
                ›
              </button>
            </span>
            <button className="chip people" onClick={() => setShowPeople((v) => !v)}>
              ● {others.length + 1}명{realPeers ? ` (접속 ${realPeers + 1})` : ''}
            </button>
          </div>
        </div>
      </header>

      {showPeople && ui && (
        <ul className="people-list">
          {ui.people.map((p, i) => (
            <li key={i} className={p.kind}>
              {p.name}
              <small>{p.kind === 'me' ? '나' : p.kind === 'peer' ? '접속 중' : '상주'}</small>
            </li>
          ))}
        </ul>
      )}

      <nav className="hud-tools">
        <div className="rooms">
          {ROOM_ORDER.map((id) => (
            <button key={id} className={id === params.room ? 'on' : ''} onClick={() => id !== params.room && engine.join(id, null)}>
              {ROOMS[id].name}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            audio.setEnabled(!sound);
            setSound(!sound);
          }}
        >
          {sound ? '소리 켬' : '소리 끔'}
        </button>
        <button
          onClick={() => {
            const next: TimeMode = time === 'auto' ? 'day' : time === 'day' ? 'night' : 'auto';
            engine.timeMode = next;
            setTime(next);
          }}
        >
          {time === 'auto' ? '시간: 지금' : time === 'day' ? '시간: 낮' : '시간: 밤'}
        </button>
        <button onClick={share}>{copied ? '복사됨' : '주소 복사'}</button>
      </nav>

      {ui?.near && !ui.sitting && (
        <button className="prompt" onClick={() => engine.interactNear()}>
          <kbd>E</kbd> {ui.near.label && <b>{ui.near.label}</b>} {ui.near.verb}
        </button>
      )}

      {ui?.sitting && <Meditation since={ui.sitSince} now={ui.now} onStand={() => engine.interactNear()} />}

      <section className="chat">
        <div className="log" ref={logRef}>
          {ui?.log.map((l) =>
            l.kind === 'system' ? (
              <p key={l.id} className="sys">
                {l.text}
              </p>
            ) : (
              <p key={l.id} className={l.kind}>
                <b>{l.who}</b> {l.text}
              </p>
            ),
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            engine.say(draft);
            setDraft('');
            chatRef.current?.blur();
          }}
        >
          <input
            ref={chatRef}
            value={draft}
            maxLength={80}
            placeholder="Enter 로 말하기"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && e.currentTarget.blur()}
          />
        </form>
      </section>

      <p className="help">WASD·방향키 / 클릭으로 걷기 · E 상호작용 · Enter 채팅</p>
    </div>
  );
}

function Meditation({ since, now, onStand }: { since: number; now: number; onStand: () => void }) {
  const secs = Math.max(0, Math.floor(now - since));
  const phase = (now - since) % 10 < 4 ? '들숨' : '날숨';
  const mm = String(Math.floor(secs / 60)).padStart(2, '0');
  const ss = String(secs % 60).padStart(2, '0');
  return (
    <div className="meditate">
      <div className="breath">
        <span>{phase}</span>
      </div>
      <div className="meditate-time">
        좌선 {mm}:{ss}
      </div>
      <button onClick={onStand}>일어나기</button>
    </div>
  );
}
