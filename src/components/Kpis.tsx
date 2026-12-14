import { Deal, STAGES, WON_STAGE, isOpen, isRisky, won } from '../lib/deals';

export function Kpis({ deals }: { deals: Deal[] }) {
  const open = deals.filter(isOpen);
  const pipe = open.reduce((a, d) => a + d.v, 0);
  const weighted = open.reduce((a, d) => a + (d.v * STAGES[d.st].p) / 100, 0);
  const wonDeals = deals.filter((d) => d.st === WON_STAGE);
  const risk = open.filter(isRisky);

  const items: { label: string; value: string; sub: string; alert?: boolean }[] = [
    { label: '진행 중 파이프라인', value: won(pipe) + '원', sub: `${open.length}건` },
    { label: '가중 예상 매출', value: won(Math.round(weighted)) + '원', sub: '단계별 확률 반영' },
    { label: '계약 완료', value: won(wonDeals.reduce((a, d) => a + d.v, 0)) + '원', sub: `${wonDeals.length}건` },
    { label: '주의 필요 딜', value: risk.length + '건', sub: '14일 무연락 또는 건강도 45점 미만', alert: true },
  ];

  return (
    <div className="kpis">
      {items.map((k) => (
        <div key={k.label} className={'kpi' + (k.alert ? ' alert' : '')}>
          <span>{k.label}</span>
          <strong className="num">{k.value}</strong>
          <small>{k.sub}</small>
        </div>
      ))}
    </div>
  );
}
