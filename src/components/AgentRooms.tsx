import { useEffect, useRef, useState } from 'react';
import { won } from '../lib/deals';
import {
  ACT_LABEL, SCENARIO_LABEL, STATUS_LABEL, STYLE_LABEL,
  agentsOf, floorOf, outcomeOf, roomStatus,
  type Agent, type Envelope, type Room, type Style,
} from '../lib/agents';

type Props = {
  rooms: Room[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
  onStep: (id: string) => void;
  onSay: (id: string, text: string) => void;
  onTune: (id: string, floorPct: number, style: Style) => void;
  onResume: (id: string) => void;
  onAbort: (id: string) => void;
  onApply: (room: Room) => void;
  onRemove: (id: string) => void;
};

const SPEEDS = [
  { k: '느리게', ms: 2200 },
  { k: '보통', ms: 1200 },
  { k: '빠르게', ms: 450 },
];

const names = (ids: string[], ag: Record<string, Agent>) => ids.map((id) => ag[id].name).join(', ');

function Msg({ m, ag }: { m: Envelope; ag: Record<string, Agent> }) {
  const from = ag[m.from];
  return (
    <li className={`msg ${m.ch} by-${from.side}`}>
      <span className={`av av-${from.side}`} aria-hidden="true">{from.mono}</span>
      <div className="mb">
        <div className="mh">
          <b>{from.name}</b>
          <span className="muted">→ {names(m.to, ag)}</span>
          <span className={`act act-${m.act}`}>{ACT_LABEL[m.act]}</span>
          {m.ch === 'internal' && <span className="chn">내부 채널</span>}
        </div>
        <p>{m.text}</p>
        {(m.body?.price != null || m.body?.slot || m.body?.slots) && (
          <div className="chips">
            {m.body?.price != null && <span className="chip num">{won(m.body.price)}원</span>}
            {m.body?.perk && <span className="chip">+ {m.body.perk}</span>}
            {m.body?.slot && <span className="chip">{m.body.slot}</span>}
            {m.body?.slots?.map((s) => <span key={s} className="chip">{s}</span>)}
          </div>
        )}
      </div>
    </li>
  );
}

/** 라운드별 제시가: 외부 채널에서 오간 가격만 */
function Offers({ room }: { room: Room }) {
  const list = room.deal.v;
  const floor = floorOf(room);
  const offers = room.log.filter((m) => m.ch === 'external' && m.body?.price != null);
  const s = room.states.seller;
  const lo = Math.min(floor, ...offers.map((m) => m.body!.price!)) * 0.95;
  const hi = list * 1.02;
  const pos = (v: number) => `${Math.max(0, Math.min(100, ((v - lo) / (hi - lo)) * 100))}%`;
  const ask = offers.filter((m) => m.from === 'seller').slice(-1)[0]?.body?.price;
  const bid = offers.filter((m) => m.from === 'buyer').slice(-1)[0]?.body?.price;
  return (
    <>
      <div className="gauge" aria-hidden="true">
        <i className="g-floor" style={{ left: pos(floor), right: `calc(100% - ${pos(list)})` }} />
        {ask != null && <b className="g-ask" style={{ left: pos(ask) }} />}
        {bid != null && <b className="g-bid" style={{ left: pos(bid) }} />}
      </div>
      <dl className="ag-facts">
        <div><dt>정가</dt><dd className="num">{won(list)}원</dd></div>
        <div><dt>하한가 <small>(비공개)</small></dt><dd className="num">{won(floor)}원</dd></div>
        <div><dt><span className="key ask" />우리 제시</dt><dd className="num">{ask != null ? won(ask) + '원' : '–'}</dd></div>
        <div><dt><span className="key bid" />바이어 제시</dt><dd className="num">{bid != null ? won(bid) + '원' : '–'}</dd></div>
      </dl>
      {offers.length > 0 && (
        <ol className="offers">
          {offers.map((m) => (
            <li key={m.id} className={m.from === 'seller' ? 'ask' : 'bid'}>
              <span>{m.from === 'seller' ? '우리' : '바이어'} · {ACT_LABEL[m.act]}</span>
              <b className="num">{won(m.body!.price!)}원</b>
            </li>
          ))}
        </ol>
      )}
      <p className="muted small">라운드 {s.round} · 스타일 ‘{STYLE_LABEL[room.states.pricing.style]}’</p>
    </>
  );
}

export function AgentRooms(p: Props) {
  const room = p.rooms.find((r) => r.id === p.selectedId) ?? p.rooms[0];
  const [auto, setAuto] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [text, setText] = useState('');
  const [floor, setFloor] = useState(85);
  const [style, setStyle] = useState<Style>('balanced');
  const logRef = useRef<HTMLOListElement>(null);
  const status = room && roomStatus(room);
  const ag = room && agentsOf(room);
  const outcome = room && outcomeOf(room);
  const finished = status === 'agreed' || status === 'failed';

  // 버스 자동 전달: 대기열이 비거나 일시정지할 때까지 한 통씩 전달
  useEffect(() => {
    if (!room || !auto || !room.queue.length) return;
    const t = window.setTimeout(() => p.onStep(room.id), SPEEDS[speed].ms);
    return () => clearTimeout(t);
  }, [room?.id, room?.seq, room?.log.length, auto, speed]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!room) return;
    setFloor(room.states.pricing.floorPct);
    setStyle(room.states.pricing.style);
    setText('');
  }, [room?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [room?.id, room?.log.length]);

  return (
    <section className="band view">
      <div className="vh">
        <h1>에이전트 룸</h1>
        <p>우리 팀 에이전트와 고객사 바이어 에이전트가 메시지 버스로 직접 협상합니다. 사람은 지켜보다가 필요할 때 개입합니다.</p>
      </div>

      {!room ? (
        <div className="fu-empty">
          <b>아직 열린 대화가 없습니다</b>
          <span>딜을 하나 골라 가격 협상이나 미팅 일정 조율을 에이전트에게 맡겨 보세요.</span>
          <div><button className="btn p" onClick={p.onNew} style={{ marginTop: 10 }}>+ 새 에이전트 대화</button></div>
        </div>
      ) : (
        <div className="ag-grid">
          <aside className="ag-rooms" aria-label="대화방">
            <button className="btn p" onClick={p.onNew}>+ 새 에이전트 대화</button>
            <ul>
              {p.rooms.map((r) => {
                const st = roomStatus(r);
                return (
                  <li key={r.id}>
                    <button aria-current={r.id === room.id ? 'true' : undefined} onClick={() => p.onSelect(r.id)}>
                      <b>{r.deal.co}</b>
                      <span>{SCENARIO_LABEL[r.scenario]} · 메시지 {r.log.length}</span>
                      <span className={`st st-${st}`}>{STATUS_LABEL[st]}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </aside>

          <section className="ag-chat" aria-label="에이전트 대화">
            <div className="ag-bar">
              <div>
                <h2>{room.deal.co} · {SCENARIO_LABEL[room.scenario]}</h2>
                <span className={`st st-${status}`}>{STATUS_LABEL[status!]}</span>
              </div>
              <div className="ag-ctl">
                <button className="btn" onClick={() => setAuto(!auto)} disabled={!room.queue.length}>
                  {auto ? '일시정지' : '자동 진행'}
                </button>
                <button className="btn" onClick={() => p.onStep(room.id)} disabled={!room.queue.length}>한 통 전달</button>
                <select aria-label="진행 속도" value={speed} onChange={(e) => setSpeed(+e.target.value)}>
                  {SPEEDS.map((s, i) => <option key={s.k} value={i}>{s.k}</option>)}
                </select>
              </div>
            </div>

            <ol className="ag-log" ref={logRef} aria-live="polite">
              {room.log.map((m) => <Msg key={m.id} m={m} ag={ag!} />)}
              {room.queue[0] && (
                <li className="pending">
                  {ag![room.queue[0].from].name} → {names(room.queue[0].to, ag!)} · {ACT_LABEL[room.queue[0].act]} 전송 중{auto ? '…' : ' (일시정지됨)'}
                </li>
              )}
            </ol>

            <form
              className="note ag-say"
              onSubmit={(e) => {
                e.preventDefault();
                const t = text.trim();
                if (!t) return;
                p.onSay(room.id, t);
                setText('');
              }}
            >
              <input
                aria-label="셀러 에이전트에게 지시"
                placeholder={finished ? '대화가 끝났습니다' : '매니저로 개입: 셀러 에이전트에게 지시 보내기'}
                disabled={finished}
                value={text}
                onChange={(e) => setText(e.target.value)}
              />
              <button className="btn p" disabled={finished}>보내기</button>
            </form>
          </section>

          <aside className="ag-side" aria-label="협상 현황">
            {status === 'escalated' && (
              <div className="ag-alert" role="alert">
                <b>매니저 판단이 필요합니다</b>
                하한가를 낮춰 적용한 뒤 재개하거나, 협상을 종료하세요.
              </div>
            )}
            {outcome && (
              <div className="ag-done">
                <span>합의 결과</span>
                <b>{outcome.price != null ? `${won(outcome.price)}원` : outcome.slot}</b>
                {outcome.perk && <small>+ {outcome.perk}</small>}
                {room.applied ? (
                  <small>파이프라인 딜에 반영했습니다.</small>
                ) : (
                  <button className="btn p" onClick={() => p.onApply(room)}>딜에 반영</button>
                )}
              </div>
            )}

            {room.scenario === 'price' && (
              <>
                <h3>협상 현황</h3>
                <Offers room={room} />
                <h3>매니저 개입</h3>
                <div className="ag-tune">
                  <label>
                    하한가 <b className="num">{floor}%</b> <span className="muted">({won(Math.round((room.deal.v * floor) / 100))}원)</span>
                    <input type="range" min={50} max={100} value={floor} disabled={finished} onChange={(e) => setFloor(+e.target.value)} />
                  </label>
                  <label>
                    스타일
                    <select value={style} disabled={finished} onChange={(e) => setStyle(e.target.value as Style)}>
                      {(Object.keys(STYLE_LABEL) as Style[]).map((s) => <option key={s} value={s}>{STYLE_LABEL[s]}</option>)}
                    </select>
                  </label>
                  <div className="row">
                    <button
                      className="btn"
                      disabled={finished || (floor === room.states.pricing.floorPct && style === room.states.pricing.style)}
                      onClick={() => p.onTune(room.id, floor, style)}
                    >
                      프라이싱에 적용
                    </button>
                    <button className="btn" disabled={status !== 'escalated'} onClick={() => p.onResume(room.id)}>재개</button>
                  </div>
                </div>
              </>
            )}
            {!finished && <button className="danger" onClick={() => p.onAbort(room.id)}>협상 종료 지시</button>}

            <h3>참여 에이전트</h3>
            <ul className="ag-roster">
              {Object.values(ag!).map((a) => (
                <li key={a.id}>
                  <span className={`av av-${a.side}`} aria-hidden="true">{a.mono}</span>
                  <div>
                    <b>{a.name}</b>
                    <span>{a.role}</span>
                    <small>아는 것: {a.knows} · 보낸 메시지 {room.log.filter((m) => m.from === a.id).length}</small>
                  </div>
                </li>
              ))}
            </ul>

            <h3>메시지 버스 대기열 <span className="muted">{room.queue.length}</span></h3>
            {room.queue.length ? (
              <ol className="ag-queue">
                {room.queue.map((m) => (
                  <li key={m.id}>
                    {ag![m.from].mono} → {m.to.map((t) => ag![t].mono).join(',')} <span className={`act act-${m.act}`}>{ACT_LABEL[m.act]}</span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="muted small">비어 있음. {finished ? '대화가 끝났습니다.' : '매니저의 다음 지시를 기다립니다.'}</p>
            )}

            <button className="danger" onClick={() => p.onRemove(room.id)}>이 대화방 삭제</button>
          </aside>
        </div>
      )}
    </section>
  );
}
