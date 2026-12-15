import { useCallback, useEffect, useRef, useState } from 'react';
import { Header } from './components/Header';
import { Kpis } from './components/Kpis';
import { PipelineBoard } from './components/PipelineBoard';
import { CustomerTable } from './components/CustomerTable';
import { DealPanel } from './components/DealPanel';
import { AddLeadModal } from './components/AddLeadModal';
import { Toast } from './components/Toast';
import { FollowUpView } from './components/FollowUpView';
import { RecommendView } from './components/RecommendView';
import { needsFollowUp } from './lib/deals';
import type { LeadRec } from './lib/dart';
import { useDeals } from './lib/useDeals';

export type View = 'pipeline' | 'customers' | 'followup' | 'recommend';
const VIEWS: View[] = ['pipeline', 'customers', 'followup', 'recommend'];
const viewFromHash = (): View => VIEWS.find((v) => location.hash === '#' + v) ?? 'pipeline';

export default function App() {
  const [view, setView] = useState<View>(viewFromHash);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState<false | { initial?: Partial<Record<'co' | 'ct' | 'ti' | 'ind', string>> }>(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const timer = useRef<number>();

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastMsg(null), 4000);
  }, []);

  const { deals, canUndo, move, addNote, remove, add, markContacted, undo } = useDeals(toast);
  const followUps = deals.filter(needsFollowUp);
  const openDeal = deals.find((d) => d.id === openId);

  const handleUndo = () => {
    undo();
    setToastMsg(null);
  };

  useEffect(() => {
    const onHash = () => setView(viewFromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (adding) setAdding(false);
      else setOpenId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [adding]);

  return (
    <>
      <Header view={view} followUpCount={followUps.length} canUndo={canUndo} onUndo={handleUndo} onAdd={() => setAdding({})} />
      <section className="band" style={{ paddingTop: 8 }}>
        <p className="sample">샘플 데이터입니다. 실제 고객이 아닌 가상의 회사로 채워 두었고, 변경 내용은 이 브라우저에만 저장됩니다.</p>
        <Kpis deals={deals} />
      </section>
      <main>
        {view === 'pipeline' && <PipelineBoard deals={deals} onOpen={setOpenId} onMove={move} />}
        {view === 'customers' && <CustomerTable
            deals={deals}
            onOpen={setOpenId}
            onDelete={(id) => {
              remove(id);
              if (openId === id) setOpenId(null);
            }}
          />}
        {view === 'followup' && <FollowUpView deals={followUps} onOpen={setOpenId} onContacted={markContacted} />}
        {view === 'recommend' && (
          <RecommendView
            existing={deals.map((d) => d.co)}
            onAdd={(l: LeadRec) => setAdding({ initial: { co: l.name, ct: l.ceo, ti: '대표이사', ind: l.industry } })}
          />
        )}
      </main>

      {openDeal && (
        <DealPanel
          deal={openDeal}
          onClose={() => setOpenId(null)}
          onMove={(st) => move(openDeal.id, st)}
          onNote={(t) => addNote(openDeal.id, t)}
          onDelete={() => {
            remove(openDeal.id);
            setOpenId(null);
          }}
        />
      )}
      {adding && (
        <AddLeadModal
          initial={adding.initial}
          onClose={() => setAdding(false)}
          onSubmit={(d) => {
            add(d);
            setAdding(false);
          }}
        />
      )}
      <Toast msg={toastMsg} onUndo={handleUndo} />
    </>
  );
}
