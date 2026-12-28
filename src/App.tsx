import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Header } from './components/Header';
import { Kpis } from './components/Kpis';
import { PipelineBoard } from './components/PipelineBoard';
import { CustomerTable } from './components/CustomerTable';
import { CompanyView } from './components/CompanyView';
import { DealPanel } from './components/DealPanel';
import { AddLeadModal } from './components/AddLeadModal';
import { Toast } from './components/Toast';
import { FollowUpView } from './components/FollowUpView';
import { LeadRecommendModal } from './components/LeadRecommendModal';
import { needsFollowUp } from './lib/deals';
import { useDeals } from './lib/useDeals';
import { useAuth } from './lib/useAuth';
import { LoginScreen } from './components/LoginScreen';
import { WalletChip } from './components/WalletChip';

const VIEWS = ['pipeline', 'customers', 'companies', 'followup'] as const;
export type View = (typeof VIEWS)[number];
const viewFromHash = (): View => VIEWS.find((v) => location.hash === `#${v}`) ?? 'pipeline';

function Workspace({ wallet }: { wallet: ReactNode }) {
  const [view, setView] = useState<View>(viewFromHash);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [recommending, setRecommending] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const timer = useRef<number>();

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastMsg(null), 4000);
  }, []);

  const { deals, canUndo, move, addNote, remove, add, importDeal, markContacted, undo } = useDeals(toast);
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
      if (recommending) setRecommending(false);
      else if (adding) setAdding(false);
      else setOpenId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [adding, recommending]);

  return (
    <>
      <Header
        view={view}
        followUpCount={followUps.length}
        canUndo={canUndo}
        onUndo={handleUndo}
        onAdd={() => setAdding(true)}
        onRecommend={() => setRecommending(true)}
        wallet={wallet}
      />
      {/* 샘플 안내와 KPI는 브라우저에 저장된 딜 기준이라, 서버 데이터를 보여주는 기업 조회에서는 숨긴다. */}
      {view !== 'companies' && (
        <section className="band" style={{ paddingTop: 8 }}>
          <p className="sample">샘플 데이터입니다. 실제 고객이 아닌 가상의 회사로 채워 두었고, 변경 내용은 이 브라우저에만 저장됩니다.</p>
          <Kpis deals={deals} />
        </section>
      )}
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
        {view === 'companies' && <CompanyView />}
        {view === 'followup' && <FollowUpView deals={followUps} onOpen={setOpenId} onContacted={markContacted} />}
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
          onClose={() => setAdding(false)}
          onSubmit={(d) => {
            add(d);
            setAdding(false);
          }}
        />
      )}
      {recommending && (
        <LeadRecommendModal
          onClose={() => setRecommending(false)}
          onAdded={(d) => importDeal(d, `${d.co} 추천 리드 추가`)}
        />
      )}
      <Toast msg={toastMsg} onUndo={handleUndo} />
    </>
  );
}

export default function App() {
  const { state, busy, error, signIn, signOut, reload } = useAuth();

  if (state.status === 'loading') return <main className="login" aria-busy="true" />;
  if (state.status === 'error') {
    return (
      <main className="login">
        <div className="login-box">
          <h1>서버에 연결할 수 없습니다</h1>
          <p>{state.message}</p>
          <button className="btn" onClick={reload}>다시 시도</button>
        </div>
      </main>
    );
  }
  if (state.status === 'signedOut') {
    return <LoginScreen config={state.config} busy={busy} error={error} onSignIn={signIn} />;
  }
  return (
    <Workspace
      wallet={<WalletChip config={state.config} address={state.address} onSignIn={signIn} onSignOut={signOut} />}
    />
  );
}
