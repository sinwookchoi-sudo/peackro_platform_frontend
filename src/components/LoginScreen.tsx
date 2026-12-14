import { hasMetaMask, type WalletConfig } from '../lib/wallet';

type Props = { config: WalletConfig; busy: boolean; error: string | null; onSignIn: () => void };

export function LoginScreen({ config, busy, error, onSignIn }: Props) {
  return (
    <main className="login">
      <div className="login-box">
        <div className="logo">
          Peackro Insight<b>.</b>
        </div>
        <h1>메타마스크 지갑으로 로그인</h1>
        <p>
          비밀번호 없이 지갑 서명으로 로그인합니다. 서명은 로그인 확인용이며 거래나 수수료가 발생하지 않습니다.
        </p>
        <p className="login-net">
          <span className="dot" /> {config.chainName} 테스트넷 · {config.tokenSymbol}
        </p>
        {hasMetaMask() ? (
          <button className="btn p login-btn" disabled={busy} onClick={onSignIn}>
            {busy ? '메타마스크에서 확인하세요…' : '메타마스크로 로그인'}
          </button>
        ) : (
          <a className="btn p login-btn" href="https://metamask.io/download/" target="_blank" rel="noreferrer">
            메타마스크 설치하기
          </a>
        )}
        {error && (
          <p className="login-err" role="alert">
            {error}
          </p>
        )}
        <ol className="login-steps">
          <li>메타마스크에서 연결할 계정을 고릅니다.</li>
          <li>{config.chainName} 네트워크로 전환을 허용합니다.</li>
          <li>로그인 메시지에 서명합니다.</li>
        </ol>
      </div>
    </main>
  );
}
