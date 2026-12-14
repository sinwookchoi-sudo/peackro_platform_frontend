import { useCallback, useEffect, useState } from 'react';
import { DAILY_COUNT, LeadRec, RecResult, getDailyLeads } from '../lib/dart';

type Props = { existing: string[]; onAdd: (lead: LeadRec) => void };

export function RecommendView({ existing, onAdd }: Props) {
  const [round, setRound] = useState(0);
  const [result, setResult] = useState<RecResult | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(
    async (r: number, force = false) => {
      setLoading(true);
      setResult(await getDailyLeads(new Set(existing), r, force));
      setLoading(false);
    },
    // 리드를 추가할 때마다 다시 부르지 않도록, 처음 목록만 기준으로 삼는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  useEffect(() => {
    load(round);
  }, [load, round]);

  const added = new Set(existing);
  const leads = result?.leads ?? [];
  const date = result ? `${result.date.slice(4, 6)}월 ${result.date.slice(6, 8)}일` : '';

  return (
    <section className="band view">
      <div className="vh">
        <h1>새 리드 추천</h1>
        <p>최근 7일 안에 DART에 공시를 낸 상장사 중에서 매일 {DAILY_COUNT}곳을 골라 드립니다.</p>
      </div>

      <div className="rec-bar">
        <span>
          {loading ? '추천을 불러오는 중…' : `${date} 추천 ${round + 1}회차 · ${leads.length}곳`}
          {result?.source === 'dart' && <span className="rec-src">출처: 금융감독원 DART</span>}
        </span>
        <div className="rec-btns">
          <button className="btn" disabled={loading || round === 0} onClick={() => setRound((r) => r - 1)}>이전 5곳</button>
          <button className="btn" disabled={loading} onClick={() => setRound((r) => r + 1)}>다른 5곳 보기</button>
          <button className="btn" disabled={loading} onClick={() => load(round, true)}>새로고침</button>
        </div>
      </div>

      {result?.source === 'sample' && !loading && (
        <div className="rec-warn" role="status">
          <b>DART에 연결하지 못해 가상의 샘플 회사를 보여주고 있습니다.</b>
          <span>
            프로젝트 폴더의 <code>.env</code> 파일에 <code>DART_API_KEY</code>를 넣고 <code>npm run dev</code>로 다시
            실행하세요. ({result.error})
          </span>
        </div>
      )}

      {loading ? (
        <div className="rec-list">
          {Array.from({ length: DAILY_COUNT }, (_, i) => (
            <div key={i} className="rec skeleton" />
          ))}
        </div>
      ) : leads.length === 0 ? (
        <div className="fu-empty">
          <b>추천할 회사가 더 없습니다.</b>
          <span>이전 회차로 돌아가거나 내일 다시 확인해 보세요.</span>
        </div>
      ) : (
        <ol className="rec-list">
          {leads.map((l, i) => {
            const isAdded = added.has(l.name);
            return (
              <li key={l.corpCode} className="rec">
                <span className="rec-no num">{round * DAILY_COUNT + i + 1}</span>
                <div className="rec-body">
                  <h2>
                    {l.name} <span className="pill">{l.market}</span>
                  </h2>
                  <p className="fu-who">
                    {l.ceo} 대표 · {l.industry}
                    {l.address && ` · ${l.address}`}
                  </p>
                  <p className="rec-why">
                    <span>추천 이유</span>
                    {l.reasonDate} 공시 「{l.reason}」
                  </p>
                  <p className="rec-links">
                    {l.reportUrl && (
                      <a href={l.reportUrl} target="_blank" rel="noreferrer">공시 원문</a>
                    )}
                    {l.homepage && (
                      <a href={l.homepage} target="_blank" rel="noreferrer">홈페이지</a>
                    )}
                  </p>
                </div>
                <button className="btn p" disabled={isAdded} onClick={() => onAdd(l)}>
                  {isAdded ? '추가됨' : '리드로 추가'}
                </button>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
