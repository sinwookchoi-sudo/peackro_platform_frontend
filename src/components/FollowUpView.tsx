import { Avatar } from './Avatar';
import { Deal, FOLLOW_UP_DAYS, STAGES, won } from '../lib/deals';

type Props = { deals: Deal[]; onOpen: (id: string) => void; onContacted: (id: string) => void };

export function FollowUpView({ deals, onOpen, onContacted }: Props) {
  const list = [...deals].sort((a, b) => b.last - a.last);

  return (
    <section className="band view">
      <div className="vh">
        <h1>재연락 필요</h1>
        <p>{FOLLOW_UP_DAYS}일 이상 연락하지 않은 진행 중 딜 {list.length}건</p>
      </div>

      {list.length === 0 ? (
        <div className="fu-empty">
          <b>모든 딜과 최근 2주 안에 연락했습니다.</b>
          <span>지금은 다시 연락할 고객이 없습니다.</span>
        </div>
      ) : (
        <div className="fu-list">
          {list.map((d) => (
            <article key={d.id} className="fu">
              <Avatar name={d.co} size={64} />
              <div className="fu-body">
                <p className="fu-msg">
                  <span className="fu-days num">{d.last}일째 무연락</span>
                  연락한 지 2주 이상이 되었습니다. 다시 한번 연락해 보세요.
                </p>
                <h2>{d.co}</h2>
                <p className="fu-who">
                  {d.ct} {d.ti} · {d.ind} · 담당 {d.ow}
                </p>
                <p className="fu-meta">
                  <span className="pill">{STAGES[d.st].k}</span>
                  <span className="num">{won(d.v)}원</span>
                  {d.memo && <span>최근 메모: {d.memo}</span>}
                </p>
              </div>
              <div className="fu-act">
                <button className="btn p" onClick={() => onContacted(d.id)}>연락 완료</button>
                <button className="btn" onClick={() => onOpen(d.id)}>상세 보기</button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
