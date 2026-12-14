import { healthClass } from '../lib/deals';

export function HealthMeter({ hp }: { hp: number }) {
  return (
    <div className="meter" title={`건강도 ${hp}`}>
      <i className={healthClass(hp)} style={{ width: `${hp}%` }} />
    </div>
  );
}
