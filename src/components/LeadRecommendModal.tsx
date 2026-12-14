import { useEffect, useRef, useState } from 'react';
import { OWNERS, type Deal } from '../lib/deals';
import { leadApi, type Recommendation, type TodayRecommendations } from '../lib/leadApi';

type Props = { onClose: () => void; onAdded: (deal: Deal) => void };

const md = (iso: string) => {
  const [, m, d] = iso.split('-');
  return `${+m}/${+d}`;
};

export function LeadRecommendModal({ onClose, onAdded }: Props) {
  const [data, setData] = useState<TodayRecommendations | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<number | null>(null);
  const [owner, setOwner] = useState(OWNERS[0]);
  const closeRef = useRef<HTMLButtonElement>(null);

  const load = () => {
    setError(null);
    setData(null);
    leadApi.today().then(setData, (e: Error) => setError(e.message));
  };

  useEffect(() => {
    load();
    closeRef.current?.focus();
  }, []);

  const replace = (r: Recommendation) =>
    setData((cur) => cur && { ...cur, items: cur.items.map((x) => (x.id === r.id ? r : x)) });

  const accept = async (r: Recommendation) => {
    setBusy(r.id);
    try {
      const deal = await leadApi.accept(r.id, owner);
      replace({ ...r, status: 'ADDED', dealId: deal.id });
      onAdded(deal);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const dismiss = async (r: Recommendation) => {
    setBusy(r.id);
    try {
      replace(await leadApi.dismiss(r.id));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <section className="rec" role="dialog" aria-modal="true" aria-labelledby="rec-title">
        <div className="rec-h">
          <div>
            <h2 id="rec-title">오늘의 추천 리드</h2>
            <p>DART 최근 공시에서 사업 확장 신호가 있는 상장사를 매일 5곳 골랐습니다{data ? ` · ${md(data.date)}` : ''}</p>
          </div>
          <button ref={closeRef} className="x" aria-label="닫기" onClick={onClose}>×</button>
        </div>

        {data && data.items.length > 0 && (
          <label className="rec-owner">
            추가할 때 영업 담당
            <select value={owner} onChange={(e) => setOwner(e.target.value)}>
              {OWNERS.map((o) => (
                <option key={o}>{o}</option>
              ))}
            </select>
          </label>
        )}

        {error && (
          <div className="rec-note bad" role="alert">
            {error}
            {!data && <button className="btn" onClick={load}>다시 시도</button>}
          </div>
        )}
        {!data && !error && <div className="rec-note" aria-live="polite">DART 공시를 불러오는 중…</div>}
        {data && !data.configured && <div className="rec-note">{data.message}</div>}
        {data && data.configured && data.items.length === 0 && <div className="rec-note">{data.message}</div>}

        {data && data.items.length > 0 && (
          <ol className="rec-list">
            {data.items.map((r) => (
              <li key={r.id} className={'rec-card' + (r.status !== 'NEW' ? ' done' : '')}>
                <div className="rec-top">
                  <h3>{r.corpName}</h3>
                  <span className="pill">{r.market}</span>
                  {r.industry && <span className="pill">{r.industry}</span>}
                </div>
                <p className="rec-reason">{r.reason}</p>
                <p className="rec-src">
                  근거 공시{' '}
                  <a href={r.dartUrl} target="_blank" rel="noreferrer">{r.reportName}</a> · {md(r.reportDate)}
                </p>
                <p className="rec-meta">
                  {r.ceo && <span>대표 {r.ceo}</span>}
                  {r.phone && <span>{r.phone}</span>}
                  {r.homepage && (
                    <a href={r.homepage} target="_blank" rel="noreferrer">홈페이지</a>
                  )}
                  {r.address && <span>{r.address}</span>}
                </p>
                <div className="rec-act">
                  {r.status === 'NEW' && (
                    <>
                      <button className="btn p" disabled={busy === r.id} onClick={() => accept(r)}>리드로 추가</button>
                      <button className="btn" disabled={busy === r.id} onClick={() => dismiss(r)}>관심 없음</button>
                    </>
                  )}
                  {r.status === 'ADDED' && <span className="rec-state ok">리드로 추가됨</span>}
                  {r.status === 'DISMISSED' && <span className="rec-state">제외함</span>}
                </div>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
