import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Header } from './components/Header';
import { Kpis } from './components/Kpis';
import { PipelineBoard } from './components/PipelineBoard';
import { CustomerTable } from './components/CustomerTable';
import { DealPanel } from './components/DealPanel';
import { AddLeadModal } from './components/AddLeadModal';
import { Toast } from './components/Toast';
import { FollowUpView } from './components/FollowUpView';
import { LeadRecommendModal } from './components/LeadRecommendModal';
import { needsFollowUp, won } from './lib/deals';
import { useDeals } from './lib/useDeals';
import { useAuth } from './lib/useAuth';
import { LoginScreen } from './components/LoginScreen';
import { WalletChip } from './components/WalletChip';
import { AgentRooms } from './components/AgentRooms';
import { NewRoomModal } from './components/NewRoomModal';
import { useAgentRooms } from './lib/useAgentRooms';
import { roomStatus, type Room } from './lib/agents';

export type View = 'pipeline' | 'customers' | 'followup' | 'agents';
const viewFromHash = (): View =>
  location.hash === '#customers'
    ? 'customers'
    : location.hash === '#followup'
      ? 'followup'
      : location.hash === '#agents'
        ? 'agents'
        : 'pipeline';

function Workspace({ wallet }: { wallet: ReactNode }) {
  const [view, setView] = useState<View>(viewFromHash);
  const [openId, setOpenId] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [recommending, setRecommending] = useState(false);
  const [newRoom, setNewRoom] = useState<{ dealId?: string } | null>(null);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const timer = useRef<number>();

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToastMsg(null), 4000);
  }, []);

  const { deals, canUndo, move, addNote, remove, add, importDeal, markContacted, applyAgent, undo } = useDeals(toast);
  const agentRooms = useAgentRooms();
  const needsManager = agentRooms.rooms.filter((r) => roomStatus(r) === 'escalated').length;

  const applyRoom = (r: Room) => {
    const st = r.states.seller;
    const ok =
      r.scenario === 'price'
        ? applyAgent(r.deal.id, { v: st.final, st: 3 }, `에이전트 협상 합의: ${won(st.final ?? r.deal.v)}원${st.perk ? ` + ${st.perk}` : ''}`)
        : applyAgent(r.deal.id, { st: 1 }, `에이전트가 미팅 확정: ${st.slot}`);
    if (ok) agentRooms.markApplied(r.id);
    else toast('원래 딜이 삭제되어 반영할 수 없습니다');
  };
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
      if (newRoom) setNewRoom(null);
      else if (recommending) setRecommending(false);
      else if (adding) setAdding(false);
      else setOpenId(null);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [adding, recommending, newRoom]);

  return (
    <>
      <Header
        view={view}
        followUpCount={followUps.length}
        agentAlertCount={needsManager}
        canUndo={canUndo}
        onUndo={handleUndo}
        onAdd={() => setAdding(true)}
        onRecommend={() => setRecommending(true)}
        wallet={wallet}
      />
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
        {view === 'agents' && (
          <AgentRooms
            rooms={agentRooms.rooms}
            selectedId={roomId}
            onSelect={setRoomId}
            onNew={() => setNewRoom({})}
            onStep={agentRooms.step}
            onSay={agentRooms.say}
            onTune={agentRooms.tune}
            onResume={agentRooms.resume}
            onAbort={agentRooms.abort}
            onApply={applyRoom}
            onRemove={agentRooms.remove}
          />
        )}
      </main>

      {openDeal && (
        <DealPanel
          deal={openDeal}
          onClose={() => setOpenId(null)}
          onMove={(st) => move(openDeal.id, st)}
          onNote={(t) => addNote(openDeal.id, t)}
          onDelegate={() => {
            setNewRoom({ dealId: openDeal.id });
            setOpenId(null);
          }}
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
      {newRoom && (
        <NewRoomModal
          deals={deals}
          initialDealId={newRoom.dealId}
          onClose={() => setNewRoom(null)}
          onSubmit={(d, scenario, style, floor) => {
            setRoomId(agentRooms.open(d, scenario, style, floor));
            setNewRoom(null);
            location.hash = '#agents';
          }}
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
