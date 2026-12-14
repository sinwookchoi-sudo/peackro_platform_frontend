/** 백엔드 API 호출. 로그인 토큰을 붙이고, 401 이면 로그아웃 이벤트를 보낸다. */
const TOKEN_KEY = 'peackro-auth-token';
export const UNAUTHORIZED_EVENT = 'peackro:unauthorized';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const token = tokenStore.get();
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...init?.headers,
      },
    });
  } catch {
    throw new Error('백엔드 서버에 연결할 수 없습니다. 서버가 실행 중인지 확인하세요.');
  }
  if (res.status === 401 && token) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.message ?? `요청에 실패했습니다 (HTTP ${res.status})`);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}
