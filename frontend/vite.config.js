import react from '@vitejs/plugin-react';
import { defineConfig, loadEnv } from 'vite';

const DEFAULT_API_BASE_URL = 'http://localhost:4000/api/v1';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  // .env 의 VITE_API_BASE_URL 에서 origin 만 뽑아 프록시 대상으로 쓴다. (팀원마다 포트가 달라도 됨)
  const apiTarget = new URL(env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL).origin;

  return {
    plugins: [react()],
    server: {
      port: 5173,
      proxy: {
        '/api': { target: apiTarget, changeOrigin: true },
      },
    },
  };
});
