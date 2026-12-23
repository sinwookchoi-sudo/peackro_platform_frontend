import type { ReactNode } from 'react';
import type { View } from '../App';

type Props = {
  view: View;
  followUpCount: number;
  agentAlertCount: number;
  canUndo: boolean;
  onUndo: () => void;
  onAdd: () => void;
  onRecommend: () => void;
  wallet?: ReactNode;
};

export function Header({ view, followUpCount, agentAlertCount, canUndo, onUndo, onAdd, onRecommend, wallet }: Props) {
  return (
    <header className="band">
      <div className="logo">
        피크로's Lead<b>.</b>
      </div>
      <nav>
        <a href="#pipeline" aria-current={view === 'pipeline' ? 'page' : undefined}>파이프라인</a>
        <a href="#customers" aria-current={view === 'customers' ? 'page' : undefined}>고객·리드</a>
        <a href="#followup" aria-current={view === 'followup' ? 'page' : undefined}>
          재연락 필요{followUpCount > 0 && <span className="badge">{followUpCount}</span>}
        </a>
        <a href="#agents" aria-current={view === 'agents' ? 'page' : undefined}>
          에이전트 룸{agentAlertCount > 0 && <span className="badge">{agentAlertCount}</span>}
        </a>
      </nav>
      <div className="top-act">
        {wallet}
        <button className="btn" disabled={!canUndo} onClick={onUndo}>되돌리기</button>
        <button className="btn" onClick={onRecommend}>새 리드 추천받기</button>
        <button className="btn p" onClick={onAdd}>+ 리드 추가</button>
      </div>
    </header>
  );
}
