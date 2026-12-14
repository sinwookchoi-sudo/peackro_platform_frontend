import { useCallback, useEffect, useState } from 'react';
import { request, tokenStore, UNAUTHORIZED_EVENT } from './http';
import { connect, ensureChain, signMessage, walletErrorMessage, type WalletConfig } from './wallet';

export type AuthState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'signedOut'; config: WalletConfig }
  | { status: 'signedIn'; config: WalletConfig; address: string | null };

type Me = { address: string; chainId: number; expiresAt: string };

/** 메타마스크 지갑 로그인 상태 (Sign-In with Ethereum) */
export function useAuth() {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setState({ status: 'loading' });
    try {
      const config = await request<WalletConfig>('/api/auth/config');
      const me = tokenStore.get() ? await request<Me>('/api/auth/me').catch(() => null) : null;
      if (!me) tokenStore.clear();
      if (me) setState({ status: 'signedIn', config, address: me.address });
      else if (!config.authRequired) setState({ status: 'signedIn', config, address: null });
      else setState({ status: 'signedOut', config });
    } catch (e) {
      setState({ status: 'error', message: (e as Error).message });
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const signOut = useCallback(async () => {
    if (tokenStore.get()) await request('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    tokenStore.clear();
    setState((s) =>
      'config' in s ? (s.config.authRequired ? { status: 'signedOut', config: s.config } : { ...s, address: null }) : s,
    );
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      tokenStore.clear();
      setState((s) => ('config' in s && s.config.authRequired ? { status: 'signedOut', config: s.config } : s));
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const signIn = useCallback(async () => {
    if (!('config' in state)) return;
    const config = state.config;
    setBusy(true);
    setError(null);
    try {
      const address = await connect();
      await ensureChain(config);
      const { message } = await request<{ message: string }>('/api/auth/challenge', {
        method: 'POST',
        body: JSON.stringify({ address, origin: location.origin }),
      });
      const signature = await signMessage(message, address);
      const session = await request<{ token: string; address: string }>('/api/auth/verify', {
        method: 'POST',
        body: JSON.stringify({ message, signature }),
      });
      tokenStore.set(session.token);
      setState({ status: 'signedIn', config, address: session.address });
    } catch (e) {
      setError(e instanceof Error && !('code' in e) ? e.message : walletErrorMessage(e));
    } finally {
      setBusy(false);
    }
  }, [state]);

  return { state, busy, error, signIn, signOut, reload: load };
}
