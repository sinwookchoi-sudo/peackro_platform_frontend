import { useState } from 'react';
import { type Deal, isOpen, won } from '../lib/deals';
import { SCENARIO_LABEL, STYLE_LABEL, type Scenario, type Style } from '../lib/agents';

type Props = {
  deals: Deal[];
  initialDealId?: string;
  onClose: () => void;
  onSubmit: (deal: Deal, scenario: Scenario, style: Style, floorPct: number) => void;
};

export function NewRoomModal({ deals, initialDealId, onClose, onSubmit }: Props) {
  const open = deals.filter(isOpen).sort((a, b) => a.co.localeCompare(b.co, 'ko'));
  const first = open.find((d) => d.id === initialDealId) ?? open[0];
  const [dealId, setDealId] = useState(first?.id ?? '');
  const [scenario, setScenario] = useState<Scenario>(first && first.st === 0 ? 'meeting' : 'price');
  const [style, setStyle] = useState<Style>('balanced');
  const [floor, setFloor] = useState(85);
  const deal = open.find((d) => d.id === dealId);

  return (
    <div className="modal" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (deal) onSubmit(deal, scenario, style, floor);
        }}
      >
        <h2>에이전트에게 맡기기</h2>
        <p className="w muted" style={{ margin: 0, fontSize: 14 }}>
          셀러·리서치·프라이싱·계약 에이전트가 팀을 이뤄 고객사 바이어 에이전트와 메시지를 주고받습니다.
        </p>
        <label className="w">
          딜
          <select required value={dealId} onChange={(e) => setDealId(e.target.value)}>
            {open.map((d) => (
              <option key={d.id} value={d.id}>{d.co} · {won(d.v)}원 · {d.ow}</option>
            ))}
          </select>
        </label>
        <label className="w">
          목표
          <select value={scenario} onChange={(e) => setScenario(e.target.value as Scenario)}>
            {(Object.keys(SCENARIO_LABEL) as Scenario[]).map((s) => (
              <option key={s} value={s}>{SCENARIO_LABEL[s]}</option>
            ))}
          </select>
        </label>
        {scenario === 'price' && (
          <>
            <label>
              협상 스타일
              <select value={style} onChange={(e) => setStyle(e.target.value as Style)}>
                {(Object.keys(STYLE_LABEL) as Style[]).map((s) => (
                  <option key={s} value={s}>{STYLE_LABEL[s]}</option>
                ))}
              </select>
            </label>
            <label>
              하한가 (정가의 %)
              <input type="number" min={50} max={100} step={1} value={floor} onChange={(e) => setFloor(Math.min(100, Math.max(50, +e.target.value || 85)))} />
            </label>
            {deal && (
              <p className="w muted" style={{ margin: 0, fontSize: 14 }}>
                정가 {won(deal.v)}원 → 하한가 {won(Math.round((deal.v * floor) / 100))}원. 하한가는 프라이싱 에이전트만 알고 바이어에게는 보내지 않습니다.
              </p>
            )}
          </>
        )}
        {!open.length && <p className="w">진행 중인 딜이 없습니다.</p>}
        <div className="acts">
          <button type="button" className="btn" onClick={onClose}>취소</button>
          <button className="btn p" disabled={!deal}>대화 시작</button>
        </div>
      </form>
    </div>
  );
}
