import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', '');
  return {
    base: env.VITE_APP_BASE || '/',
    plugins: [react()],
    server: {
      port: 3000,
      proxy: {
        '/api/': 'http://localhost:5055',
        '/WashImg/': 'http://localhost:5055',
        '/CareIns/': 'http://localhost:5055',
      },
    },
  };
});
