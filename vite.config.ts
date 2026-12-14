import { defineConfig, loadEnv, type ProxyOptions } from 'vite';
import react from '@vitejs/plugin-react';

// /api 요청은 백엔드(Spring Boot)로 넘긴다. 포트가 다르면 .env.local 에 VITE_API_TARGET=http://localhost:8081
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const api: ProxyOptions = {
    target: env.VITE_API_TARGET || 'http://localhost:8080',
    // 프록시를 거치면 같은 출처 요청이므로 Origin 을 빼서 백엔드 CORS 검사에 걸리지 않게 한다.
    configure: (proxy) => proxy.on('proxyReq', (req) => req.removeHeader('origin')),
  };
  return {
    plugins: [react()],
    server: { proxy: { '/api': api } },
    preview: { proxy: { '/api': api } },
  };
});
