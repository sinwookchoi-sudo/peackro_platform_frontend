import { useState } from 'react';
import { INDUSTRIES, OWNERS, STAGES, WON_STAGE } from '../lib/deals';
import type { NewDeal } from '../lib/useDeals';

type Props = { initial?: Partial<Record<'co' | 'ct' | 'ti' | 'ind', string>>; onClose: () => void; onSubmit: (d: NewDeal) => void };

export function AddLeadModal({ initial, onClose, onSubmit }: Props) {
  const [form, setForm] = useState({ co: '', ct: '', ti: '', ind: '', v: '50', st: '0', ow: OWNERS[0], ...initial });
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit({
            co: form.co.trim(),
            ct: form.ct.trim(),
            ti: form.ti.trim(),
            ind: form.ind.trim() || '기타',
            v: Math.max(0, Math.round(+form.v || 0)),
            st: +form.st,
            ow: form.ow,
          });
        }}
      >
        <h2>리드 추가</h2>
        <label className="w">회사명<input autoFocus required value={form.co} onChange={set('co')} /></label>
        <label>담당자<input required value={form.ct} onChange={set('ct')} /></label>
        <label>직책<input value={form.ti} onChange={set('ti')} /></label>
        <label>업종<input list="ind" value={form.ind} onChange={set('ind')} /></label>
        <label>예상 금액(백만원)<input type="number" min={0} step={1} required value={form.v} onChange={set('v')} /></label>
        <label>
          단계
          <select value={form.st} onChange={set('st')}>
            {STAGES.slice(0, WON_STAGE).map((s, i) => (
              <option key={s.k} value={i}>{s.k}</option>
            ))}
          </select>
        </label>
        <label>
          영업 담당
          <select value={form.ow} onChange={set('ow')}>
            {OWNERS.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
        <div className="acts">
          <button type="button" className="btn" onClick={onClose}>취소</button>
          <button className="btn p">추가</button>
        </div>
        <datalist id="ind">
          {INDUSTRIES.map((i) => (
            <option key={i} value={i} />
          ))}
        </datalist>
      </form>
    </div>
  );
}
