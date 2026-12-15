import { useEffect, useState } from 'react';
import { onWalletChange, shortAddress, tokenBalance, type WalletConfig } from '../lib/wallet';

type Props = { config: WalletConfig; address: string | null; onSignIn: () => void; onSignOut: () => void };

export function WalletChip({ config, address, onSignIn, onSignOut }: Props) {
  const [balance, setBalance] = useState<string | null>(null);

  useEffect(() => {
    if (!address) return;
    let alive = true;
    const refresh = () => tokenBalance(config, address).then((b) => alive && setBalance(b));
    refresh();
    const off = onWalletChange(async () => {
      const accounts = (await window.ethereum?.request({ method: 'eth_accounts' }).catch(() => [])) as string[];
      // 메타마스크에서 다른 계정으로 바꾸면 로그아웃한다.
      if (!accounts?.some((a) => a.toLowerCase() === address.toLowerCase())) onSignOut();
      else refresh();
    });
    return () => {
      alive = false;
      off();
    };
  }, [config, address, onSignOut]);

  if (!address) {
    return (
      <button className="btn wallet" onClick={onSignIn}>
        지갑 연결
      </button>
    );
  }

  return (
    <div className="wallet" title={`${address} · ${config.chainName}`}>
      <span className="dot" aria-label={config.chainName} />
      <span className="num">{shortAddress(address)}</span>
      {balance !== null && (
        <span className="bal num">
          {balance} {config.tokenSymbol}
        </span>
      )}
      <button className="wallet-out" onClick={onSignOut}>로그아웃</button>
    </div>
  );
}
