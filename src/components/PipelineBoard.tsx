import { useState } from 'react';
import { Deal, STAGES, isRisky, won } from '../lib/deals';
import { HealthMeter } from './HealthMeter';
import { Avatar } from './Avatar';

type Props = { deals: Deal[]; onOpen: (id: string) => void; onMove: (id: string, st: number) => void };

export function PipelineBoard({ deals, onOpen, onMove }: Props) {
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<number | null>(null);

  const endDrag = () => {
    setDragId(null);
    setOverCol(null);
  };

  return (
    <section className="band view">
      <div className="vh">
        <h1>리드 파이프라인</h1>
        <p>카드를 끌어서 단계를 옮기고, 누르면 상세 인사이트가 열립니다.</p>
      </div>
      <div className="board">
        {STAGES.map((s, i) => {
          const ds = deals.filter((d) => d.st === i).sort((a, b) => b.v - a.v);
          return (
            <div
              key={s.k}
              className={'col' + (overCol === i ? ' over' : '')}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                setOverCol(i);
              }}
              onDrop={(e) => {
                if (!dragId) return;
                e.preventDefault();
                onMove(dragId, i);
                endDrag();
              }}
            >
              <div className="ch">
                <div>
                  <b>{s.k}</b> <span>{ds.length}건</span>
                </div>
                <span>
                  {s.p}%<span className="sum">{won(ds.reduce((a, d) => a + d.v, 0))}</span>
                </span>
              </div>
              <div className="cards">
                {ds.map((d) => (
                  <DealCard
                    key={d.id}
                    deal={d}
                    dragging={dragId === d.id}
                    onClick={() => onOpen(d.id)}
                    onDragStart={(e) => {
                      setDragId(d.id);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', d.id);
                    }}
                    onDragEnd={endDrag}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

type CardProps = {
  deal: Deal;
  dragging: boolean;
  onClick: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragEnd: () => void;
};

function DealCard({ deal: d, dragging, onClick, onDragStart, onDragEnd }: CardProps) {
  return (
    <button
      className={'card' + (dragging ? ' drag' : '')}
      draggable
      onClick={onClick}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
    >
      <Avatar name={d.co} size={52} />
      <div className="card-body">
        <div className="co">{d.co}</div>
        <div className="who">
          {d.ct} · {d.ind} · {d.last}일 전
        </div>
        <div className="v num">{won(d.v)}원</div>
        <div className="ft">
          <HealthMeter hp={d.hp} />
          {isRisky(d) ? (
            <span className="flag">{d.last >= 14 ? `${d.last}일 무연락` : '건강도 낮음'}</span>
          ) : (
            <span>{d.ow}</span>
          )}
        </div>
      </div>
    </button>
  );
}
