/** 메타마스크 (EIP-1193) 연동. 외부 라이브러리 없이 window.ethereum 을 직접 쓴다. */

type Eip1193 = {
  isMetaMask?: boolean;
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, cb: (...args: unknown[]) => void) => void;
  removeListener?: (event: string, cb: (...args: unknown[]) => void) => void;
};

declare global {
  interface Window {
    ethereum?: Eip1193;
  }
}

export type WalletConfig = {
  authRequired: boolean;
  chainId: number;
  chainIdHex: string;
  chainName: string;
  tokenSymbol: string;
  tokenAddress: string | null;
};

export class WalletError extends Error {}

export const hasMetaMask = () => typeof window !== 'undefined' && !!window.ethereum;

function provider(): Eip1193 {
  if (!window.ethereum) throw new WalletError('메타마스크가 설치되어 있지 않습니다.');
  return window.ethereum;
}

/** 사용자가 거절했을 때 등 메타마스크 오류를 읽기 쉬운 문장으로 */
export function walletErrorMessage(e: unknown): string {
  const err = e as { code?: number; message?: string };
  if (err?.code === 4001) return '메타마스크에서 요청을 거절했습니다.';
  if (err?.code === -32002) return '메타마스크에 이미 열린 요청이 있습니다. 메타마스크 창을 확인하세요.';
  return err?.message ?? '메타마스크 요청에 실패했습니다.';
}

export async function connect(): Promise<string> {
  const accounts = (await provider().request({ method: 'eth_requestAccounts' })) as string[];
  if (!accounts?.length) throw new WalletError('연결된 지갑 계정이 없습니다.');
  return accounts[0];
}

/** 지정한 네트워크(Sepolia)로 바꾼다. */
export async function ensureChain(cfg: WalletConfig): Promise<void> {
  const current = (await provider().request({ method: 'eth_chainId' })) as string;
  if (parseInt(current, 16) === cfg.chainId) return;
  try {
    await provider().request({ method: 'wallet_switchEthereumChain', params: [{ chainId: cfg.chainIdHex }] });
  } catch (e) {
    if ((e as { code?: number }).code === 4902) {
      throw new WalletError(`메타마스크에 ${cfg.chainName} 네트워크가 없습니다. 설정 > 네트워크에서 테스트 네트워크 표시를 켜 주세요.`);
    }
    throw e;
  }
}

/** personal_sign (EIP-191) */
export async function signMessage(message: string, address: string): Promise<string> {
  const hex = '0x' + Array.from(new TextEncoder().encode(message), (b) => b.toString(16).padStart(2, '0')).join('');
  return (await provider().request({ method: 'personal_sign', params: [hex, address] })) as string;
}

/** ERC-20 잔액 (소수점 반영한 문자열). 토큰 주소가 없거나 조회에 실패하면 null */
export async function tokenBalance(cfg: WalletConfig, address: string): Promise<string | null> {
  if (!cfg.tokenAddress || !hasMetaMask()) return null;
  try {
    const call = (data: string) =>
      provider().request({ method: 'eth_call', params: [{ to: cfg.tokenAddress, data }, 'latest'] }) as Promise<string>;
    const [raw, dec] = await Promise.all([
      call('0x70a08231' + address.toLowerCase().replace(/^0x/, '').padStart(64, '0')), // balanceOf(address)
      call('0x313ce567'), // decimals()
    ]);
    const value = BigInt(raw === '0x' ? 0 : raw);
    const decimals = Number(BigInt(dec === '0x' ? 18 : dec));
    const base = 10n ** BigInt(decimals);
    const whole = value / base;
    const frac = (value % base).toString().padStart(decimals, '0').slice(0, 2).replace(/0+$/, '');
    return whole.toLocaleString('ko-KR') + (frac ? '.' + frac : '');
  } catch {
    return null;
  }
}

export const shortAddress = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function onWalletChange(cb: () => void): () => void {
  const eth = window.ethereum;
  if (!eth?.on) return () => {};
  eth.on('accountsChanged', cb);
  eth.on('chainChanged', cb);
  return () => {
    eth.removeListener?.('accountsChanged', cb);
    eth.removeListener?.('chainChanged', cb);
  };
}
