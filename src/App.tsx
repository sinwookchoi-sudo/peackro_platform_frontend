import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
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
import { needsFollowUp, type Deal } from './lib/deals';
import { useDeals } from './lib/useDeals';
import { useAuth } from './lib/useAuth';
import { LoginScreen } from './components/LoginScreen';
import { WalletChip } from './components/WalletChip';

const VIEWS = ['pipeline', 'customers', 'companies', 'followup'] as const;
export type View = (typeof VIEWS)[number];
const NO_DEALS: Deal[] = [];
const viewFromHash = (): View => VIEWS.find((v) => location.hash === `#${v}`) ?? 'pipeline';

function Workspace({ wallet }: { wallet: ReactNode }) {
  const [view, setView] = useState<View>(viewFromHash);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [recommending, setRecommending] = useState(false);
  const [toastMsg, setToastMsg] = useState<{ msg: string; undoable: boolean } | null>(null);
  const timer = useRef<number>();

  const toast = useCallback((msg: string, undoable = true) => {
    setToastMsg({ msg, undoable });
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastMsg(null), 4000);
  }, []);

  const { deals: loaded, canUndo, loading, error, reload, move, addNote, remove, add, added, markContacted, undo } =
    useDeals(toast);
  const deals = loaded ?? NO_DEALS;
  const industries = useMemo(() => [...new Set(deals.map((d) => d.ind))].sort(), [deals]);
  const followUps = deals.filter(needsFollowUp);
  const openDeal = deals.find((d) => d.id === openId);

  const handleUndo = () => {
    setToastMsg(null);
    undo();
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
      {error && (
        <div className="band">
          <div className="rec-note bad" role="alert">
            {error}
            <button className="btn" disabled={loading} onClick={reload}>다시 시도</button>
          </div>
        </div>
      )}
      {!loaded && !error && (
        <div className="band">
          <div className="rec-note" aria-live="polite">딜을 불러오는 중…</div>
        </div>
      )}
      {loaded && (
        <section className="band" style={{ paddingTop: 8 }}>
          <Kpis deals={deals} />
        </section>
      )}
      {loaded && (
        <main>
          {view === 'pipeline' && <PipelineBoard deals={deals} onOpen={setOpenId} onMove={move} />}
          {view === 'customers' && <CustomerTable
              deals={deals}
              onOpen={setOpenId}
              onDelete={remove}
            />}
          {view === 'companies' && <CompanyView deals={deals} loading={loading} onReload={reload} />}
          {view === 'followup' && <FollowUpView deals={followUps} onOpen={setOpenId} onContacted={markContacted} />}
        </main>
      )}

      {openDeal && (
        <DealPanel
          deal={openDeal}
          onClose={() => setOpenId(null)}
          onMove={(st) => move(openDeal.id, st)}
          onNote={(t) => addNote(openDeal.id, t)}
          onDelete={async () => {
            if (await remove(openDeal)) setOpenId(null);
          }}
        />
      )}
      {adding && (
        <AddLeadModal industries={industries} onClose={() => setAdding(false)} onSubmit={add} />
      )}
      {recommending && (
        <LeadRecommendModal
          onClose={() => setRecommending(false)}
          onAdded={added}
        />
      )}
      <Toast msg={toastMsg?.msg ?? null} onUndo={toastMsg?.undoable ? handleUndo : undefined} />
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
