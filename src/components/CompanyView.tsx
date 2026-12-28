import { useCallback, useEffect, useMemo, useState } from 'react';
import { companyApi, companyKey, toCompanies, type Company } from '../lib/companyApi';
import { STAGES, WON_STAGE, won } from '../lib/deals';
import { CompanyPanel } from './CompanyPanel';
import { HealthMeter } from './HealthMeter';

type SortKey = 'name' | 'count' | 'amount' | 'health' | 'last';
const COLS: { k?: SortKey; label: string; right?: boolean }[] = [
  { k: 'name', label: '회사' },
  { label: '담당자' },
  { label: '단계' },
  { k: 'count', label: '딜', right: true },
  { k: 'amount', label: '예상 금액', right: true },
  { k: 'health', label: '건강도' },
  { k: 'last', label: '최근 연락', right: true },
  { label: '영업 담당' },
];
const DESC_FIRST: SortKey[] = ['amount', 'count', 'health'];

const compare = (a: Company, b: Company, k: SortKey) => {
  if (k === 'name') return a.name.localeCompare(b.name, 'ko');
  if (k === 'count') return a.deals.length - b.deals.length;
  return a[k] - b[k];
};

const matches = (c: Company, q: string) =>
  !q ||
  c.key.includes(companyKey(q)) ||
  c.deals.some((d) => [d.co, d.ct, d.ti, d.ind].join(' ').toLowerCase().includes(q));

const uniqueSorted = (xs: string[]) => [...new Set(xs)].sort((a, b) => a.localeCompare(b, 'ko'));

/** 기업 조회: 백엔드 DB의 딜을 회사 단위로 묶어 검색한다. */
export function CompanyView() {
  const [companies, setCompanies] = useState<Company[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [f, setF] = useState({ q: '', ind: '', st: '', ow: '' });
  const [sort, setSort] = useState<{ k: SortKey; dir: number }>({ k: 'amount', dir: -1 });

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCompanies(toCompanies(await companyApi.deals()));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const industries = useMemo(() => uniqueSorted((companies ?? []).flatMap((c) => c.deals.map((d) => d.ind))), [companies]);
  const owners = useMemo(() => uniqueSorted((companies ?? []).flatMap((c) => c.owners)), [companies]);

  const rows = useMemo(() => {
    const q = f.q.trim().toLowerCase();
    return (companies ?? [])
      .filter(
        (c) =>
          matches(c, q) &&
          // 업종·단계·담당은 같은 딜 하나가 모두 만족해야 한다.
          c.deals.some((d) => (!f.ind || d.ind === f.ind) && (f.st === '' || d.st === +f.st) && (!f.ow || d.ow === f.ow)),
      )
      .sort((a, b) => compare(a, b, sort.k) * sort.dir);
  }, [companies, f, sort]);

  const toggleSort = (k: SortKey) =>
    setSort((s) => (s.k === k ? { k, dir: -s.dir } : { k, dir: DESC_FIRST.includes(k) ? -1 : 1 }));

  const closePanel = useCallback(() => setOpenKey(null), []);
  const open = companies?.find((c) => c.key === openKey);

  return (
    <section className="band view">
      <div className="vh">
        <h1>기업 조회</h1>
        {companies && <p>{`${rows.length}곳 표시 · 전체 ${companies.length}곳`}</p>}
      </div>
      <div className="tools">
        <input type="search" placeholder="회사, 담당자, 업종 검색" aria-label="기업 검색" value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
        <select aria-label="업종" value={f.ind} onChange={(e) => setF({ ...f, ind: e.target.value })}>
          <option value="">전체 업종</option>
          {industries.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select aria-label="단계" value={f.st} onChange={(e) => setF({ ...f, st: e.target.value })}>
          <option value="">전체 단계</option>
          {STAGES.map((s, i) => (
            <option key={s.k} value={i}>{s.k}</option>
          ))}
        </select>
        <select aria-label="영업 담당" value={f.ow} onChange={(e) => setF({ ...f, ow: e.target.value })}>
          <option value="">전체 담당</option>
          {owners.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <button className="btn" disabled={loading} onClick={load}>{loading ? '불러오는 중…' : '새로고침'}</button>
      </div>

      {error && (
        <div className="rec-note bad" role="alert">
          {error}
          <button className="btn" onClick={load}>다시 시도</button>
        </div>
      )}
      {!companies && !error && <div className="rec-note" aria-live="polite">기업 목록을 불러오는 중…</div>}

      {companies && (
        <div className="scroll co-list">
          <table>
            <thead>
              <tr>
                {COLS.map(({ k, label, right }) => (
                  <th
                    key={label}
                    className={right ? 'r' : ''}
                    aria-sort={k && sort.k === k ? (sort.dir > 0 ? 'ascending' : 'descending') : undefined}
                  >
                    {k ? (
                      <button data-dir={sort.k === k ? (sort.dir > 0 ? '↑' : '↓') : undefined} onClick={() => toggleSort(k)}>
                        {label}
                      </button>
                    ) : (
                      label
                    )}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((c) => {
                const [recent] = c.deals;
                const stages = [...new Set(c.deals.map((d) => d.st))].sort((a, b) => b - a);
                return (
                  <tr key={c.key} tabIndex={0} onClick={() => setOpenKey(c.key)} onKeyDown={(e) => e.key === 'Enter' && setOpenKey(c.key)}>
                    <td>
                      <b>{c.name}</b>
                      <br />
                      <small className="muted">{c.industry}</small>
                    </td>
                    <td>
                      {recent.ct}
                      <br />
                      <small className="muted">{recent.ti}</small>
                    </td>
                    <td>
                      <span className="pills">
                        {stages.map((st) => (
                          <span key={st} className={'pill' + (st === WON_STAGE ? ' s4' : '')}>{STAGES[st].k}</span>
                        ))}
                      </span>
                    </td>
                    <td className="r num">{c.deals.length}</td>
                    <td className="r num">{won(c.amount)}</td>
                    <td>
                      <div className="hs">
                        <HealthMeter hp={c.health} />
                        <span className="num">{c.health}</span>
                      </div>
                    </td>
                    <td className="r">{c.last}일 전</td>
                    <td>{c.owners.join(', ')}</td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr>
                  <td colSpan={COLS.length} className="empty">
                    {companies.length ? '조건에 맞는 기업이 없습니다.' : '등록된 기업이 없습니다.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {open && <CompanyPanel key={open.key} company={open} onClose={closePanel} />}
    </section>
  );
}
