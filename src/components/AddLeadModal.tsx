import { useState } from 'react';
import { OWNERS, STAGES, WON_STAGE } from '../lib/deals';
import type { NewDeal } from '../lib/dealApi';

/** onSubmit 이 false 를 돌려주면(저장 실패) 입력을 유지한다. */
type Props = { industries: string[]; onClose: () => void; onSubmit: (d: NewDeal) => Promise<boolean> };

export function AddLeadModal({ industries, onClose, onSubmit }: Props) {
  const [form, setForm] = useState({ co: '', ct: '', ti: '', ind: '', v: '50', st: '0', ow: OWNERS[0] });
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          const ok = await onSubmit({
            co: form.co.trim(),
            ct: form.ct.trim(),
            ti: form.ti.trim(),
            ind: form.ind.trim() || '기타',
            v: Math.max(0, Math.round(+form.v || 0)),
            st: +form.st,
            ow: form.ow,
          });
          if (ok) onClose();
          else setBusy(false);
        }}
      >
        <h2>리드 추가</h2>
        <label className="w">회사명<input autoFocus required maxLength={100} value={form.co} onChange={set('co')} /></label>
        <label>담당자<input required maxLength={50} value={form.ct} onChange={set('ct')} /></label>
        <label>직책<input maxLength={50} value={form.ti} onChange={set('ti')} /></label>
        <label>업종<input list="ind" maxLength={50} value={form.ind} onChange={set('ind')} /></label>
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
          <button className="btn p" disabled={busy}>추가</button>
        </div>
        <datalist id="ind">
          {industries.map((i) => (
            <option key={i} value={i} />
          ))}
        </datalist>
      </form>
    </div>
  );
}
