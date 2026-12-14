import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * OpenDART는 CORS를 지원하지 않고 API 키를 쿼리로 받기 때문에,
 * 브라우저 대신 Vite 서버가 키를 붙여 호출한다. 키는 번들에 들어가지 않는다.
 * (`DART_API_KEY`는 VITE_ 접두사가 없어서 클라이언트 코드에서 읽을 수 없음)
 */
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const key = env.DART_API_KEY ?? '';

  const dartProxy: Record<string, ProxyOptions> = {
    '/api/dart': {
      target: 'https://opendart.fss.or.kr',
      changeOrigin: true,
      rewrite: (path) => {
        const url = new URL(path.replace(/^\/api\/dart/, '/api'), 'http://x');
        url.searchParams.set('crtfc_key', key);
        return url.pathname + url.search;
      },
    },
  };

  return {
    plugins: [react()],
    server: { proxy: dartProxy },
    preview: { proxy: dartProxy },
  };
});
