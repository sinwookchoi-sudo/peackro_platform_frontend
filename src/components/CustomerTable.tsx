import { useEffect, useMemo, useState } from 'react';
import { Deal, OWNERS, STAGES, WON_STAGE, isRisky, won } from '../lib/deals';
import { HealthMeter } from './HealthMeter';
import { Avatar } from './Avatar';

type SortKey = 'co' | 'ct' | 'st' | 'v' | 'hp' | 'last' | 'ow';
const COLS: { k: SortKey; label: string; right?: boolean }[] = [
  { k: 'co', label: '회사' },
  { k: 'ct', label: '담당자' },
  { k: 'st', label: '단계' },
  { k: 'v', label: '금액', right: true },
  { k: 'hp', label: '건강도' },
  { k: 'last', label: '최근 연락', right: true },
  { k: 'ow', label: '영업 담당' },
];
const DESC_FIRST: SortKey[] = ['v', 'hp', 'st'];
const FILTER_KEY = 'deal-insights-v1f';

type Filters = { q: string; s: string; o: string };
function loadFilters(): Filters {
  try {
    return { q: '', s: '', o: '', ...JSON.parse(sessionStorage.getItem(FILTER_KEY) || '{}') };
  } catch {
    return { q: '', s: '', o: '' };
  }
}

type Props = { deals: Deal[]; onOpen: (id: string) => void; onDelete: (id: string) => void };

export function CustomerTable({ deals, onOpen, onDelete }: Props) {
  const [f, setF] = useState<Filters>(loadFilters);
  const [sortK, setSortK] = useState<SortKey>('v');
  const [sortDir, setSortDir] = useState(-1);

  useEffect(() => {
    try {
      sessionStorage.setItem(FILTER_KEY, JSON.stringify(f));
    } catch {
      /* ignore */
    }
  }, [f]);

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return deals
      .filter(
        (d) =>
          (!q || [d.co, d.ct, d.ind, d.ti].join(' ').toLowerCase().includes(q)) &&
          (f.s === '' || d.st === +f.s) &&
          (!f.o || d.ow === f.o),
      )
      .sort((a, b) => (a[sortK] > b[sortK] ? 1 : a[sortK] < b[sortK] ? -1 : 0) * sortDir);
  }, [deals, f, sortK, sortDir]);

  const toggleSort = (k: SortKey) => {
    if (sortK === k) setSortDir((d) => -d);
    else {
      setSortK(k);
      setSortDir(DESC_FIRST.includes(k) ? -1 : 1);
    }
  };

  return (
    <section className="band view">
      <div className="vh">
        <h1>고객·리드</h1>
        <p>{`${rows.length}건 표시 · 전체 ${deals.length}건`}</p>
      </div>
      <div className="tools">
        <input type="search" placeholder="회사, 담당자, 업종 검색" aria-label="검색" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select aria-label="단계" value={f.s} onChange={(e) => setF({ ...f, s: e.target.value })}>
          <option value="">전체 단계</option>
          {STAGES.map((s, i) => (
            <option key={s.k} value={i}>{s.k}</option>
          ))}
        </select>
        <select aria-label="영업 담당" value={f.o} onChange={(e) => setF({ ...f, o: e.target.value })}>
          <option value="">전체 담당</option>
          {OWNERS.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              {COLS.map((c) => (
                <th key={c.k} className={c.right ? 'r' : ''}>
                  <button data-dir={sortK === c.k ? (sortDir > 0 ? '↑' : '↓') : undefined} onClick={() => toggleSort(c.k)}>
                    {c.label}
                  </button>
                </th>
              ))}
              <th className="r"><span className="sr-only">삭제</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((d) => (
                <tr key={d.id} tabIndex={0} onClick={() => onOpen(d.id)} onKeyDown={(e) => e.key === 'Enter' && onOpen(d.id)}>
                  <td>
                    <div className="co-cell">
                      <Avatar name={d.co} size={40} />
                      <div>
                        <b>{d.co}</b>
                        <small className="muted">{d.ind}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    {d.ct}
                    <br />
                    <small className="muted">{d.ti}</small>
                  </td>
                  <td>
                    <span className={'pill' + (d.st === WON_STAGE ? ' s4' : '')}>{STAGES[d.st].k}</span>
                  </td>
                  <td className="r num">{won(d.v)}</td>
                  <td>
                    <div className="hs">
                      <HealthMeter hp={d.hp} />
                      <span className="num">{d.hp}</span>
                    </div>
                  </td>
                  <td className={'r' + (isRisky(d) && d.last >= 14 ? ' flag' : '')}>{d.last}일 전</td>
                  <td>{d.ow}</td>
                  <td className="r">
                    <button
                      className="row-del"
                      aria-label={`${d.co} 리드 삭제`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(d.id);
                      }}
                      onKeyDown={(e) => e.stopPropagation()}
                    >
                      삭제
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={8} className="empty">조건에 맞는 고객이 없습니다.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
