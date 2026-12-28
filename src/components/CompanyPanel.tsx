import { useEffect, useRef, useState } from 'react';
import type { Company } from '../lib/companies';
import { dealApi, type Insights } from '../lib/dealApi';
import { Deal, STAGES, WON_STAGE, won } from '../lib/deals';

function DealInsights({ deal: d }: { deal: Deal }) {
  const [data, setData] = useState<Insights | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setData(null);
    setError(null);
    dealApi.insights(d.id).then(
      (r) => alive && setData(r),
      (e: Error) => alive && setError(e.message),
    );
    return () => {
      alive = false;
    };
  }, [d]);

  return (
    <article className="co-deal">
      <div className="co-deal-h">
        <span className={'pill' + (d.st === WON_STAGE ? ' s4' : '')}>{STAGES[d.st].k}</span>
        <b className="num">{won(d.v)}</b>
        <span className="muted">건강도 {d.hp}</span>
      </div>
      <p className="muted">
        {d.ct} {d.ti} · 담당 {d.ow} · 마지막 연락 {d.lastContactDate}
      </p>
      {error && <p className="flag" role="alert">인사이트를 불러오지 못했습니다. {error}</p>}
      {!data && !error && <p className="muted" aria-live="polite">인사이트를 불러오는 중…</p>}
      {data && (
        <>
          <div className="next">
            <span>추천 다음 행동</span>
            {data.nextAction}
          </div>
          <ul className="sig">
            {data.signals.map((s, i) => (
              <li key={i} className={s.tone}>{s.text}</li>
            ))}
          </ul>
        </>
      )}
    </article>
  );
}

/** 기업 상세 (조회 전용) */
export function CompanyPanel({ company: c, onClose }: { company: Company; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      opener?.focus();
    };
  }, [onClose]);

  const log = c.deals
    .flatMap((d) => [...d.log].reverse())
    .sort((a, b) => b.date.localeCompare(a.date));

  return (
    <>
      <div className="scrim" onClick={onClose} />
      <aside className="panel" role="dialog" aria-modal="true" aria-label={`${c.name} 기업 상세`}>
        <div className="ph">
          <div>
            <h2>{c.name}</h2>
            <p>{c.industry} · 영업 담당 {c.owners.join(', ')}</p>
          </div>
          <button ref={closeRef} className="x" aria-label="닫기" onClick={onClose}>×</button>
        </div>

        <div className="facts">
          <div><span>예상 금액 합계</span><b>{won(c.amount)}</b></div>
          <div><span>딜</span><b>{c.deals.length}건</b></div>
          <div><span>최근 연락</span><b>{c.last}일 전</b></div>
        </div>

        <h3>딜과 인사이트</h3>
        {c.deals.map((d) => (
          <DealInsights key={d.id} deal={d} />
        ))}

        <h3>활동 기록</h3>
        <ul className="log">
          {log.map((l, i) => (
            <li key={i}><span>{l.date.slice(2).replace(/-/g, '.')}</span>{l.t}</li>
          ))}
        </ul>
      </aside>
    </>
  );
}
