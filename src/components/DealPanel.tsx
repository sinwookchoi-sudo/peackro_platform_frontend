import { useEffect, useRef, useState } from 'react';
import { Deal, STAGES, nextAction, signals, won } from '../lib/deals';

type Props = {
  deal: Deal;
  onClose: () => void;
  onMove: (st: number) => void;
  onNote: (text: string) => void;
  onDelete: () => void;
  onDelegate: () => void;
};

export function DealPanel({ deal: d, onClose, onMove, onNote, onDelete, onDelegate }: Props) {
  const [note, setNote] = useState('');
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
  }, [d.id]);

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="panel" aria-label="딜 상세">
        <div className="ph">
          <div>
            <h2>{d.co}</h2>
            <p>
              {d.ct} {d.ti} · {d.ind} · 담당 {d.ow}
            </p>
          </div>
          <button ref={closeRef} className="x" aria-label="닫기" onClick={onClose}>×</button>
        </div>

        <div className="facts">
          <div><span>예상 금액</span><b>{won(d.v)}</b></div>
          <div><span>건강도</span><b style={{ color: d.hp < 45 ? 'var(--red)' : 'inherit' }}>{d.hp}</b></div>
          <div><span>성사 확률</span><b>{STAGES[d.st].p}%</b></div>
        </div>

        <div className="next">
          <span>추천 다음 행동</span>
          {nextAction(d)}
        </div>

        {d.st < STAGES.length - 1 && (
          <button className="btn delegate" onClick={onDelegate}>에이전트에게 협상·일정 조율 맡기기</button>
        )}

        <h3>단계</h3>
        <div className="steps">
          {STAGES.map((s, i) => (
            <button key={s.k} aria-pressed={i === d.st} onClick={() => onMove(i)}>{s.k}</button>
          ))}
        </div>

        <h3>인사이트</h3>
        <ul className="sig">
          {signals(d).map(([tone, text], i) => (
            <li key={i} className={tone}>{text}</li>
          ))}
        </ul>

        <h3>활동 기록</h3>
        <ul className="log">
          {d.log
            .slice()
            .reverse()
            .map((l, i) => (
              <li key={i}><span>{l.d}</span>{l.t}</li>
            ))}
        </ul>
        <form
          className="note"
          onSubmit={(e) => {
            e.preventDefault();
            const t = note.trim();
            if (!t) return;
            onNote(t);
            setNote('');
          }}
        >
          <input placeholder="통화·미팅 메모 남기기" aria-label="메모" value={note} onChange={(e) => setNote(e.target.value)} />
          <button className="btn p">기록</button>
        </form>

        <button className="danger" onClick={onDelete}>이 리드 삭제</button>
      </aside>
    </>
  );
}
