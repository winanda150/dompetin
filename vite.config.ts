import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  esbuild: {
    legalComments: 'none',
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.includes('/node_modules/')) {
            return undefined;
          }
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'vendor';
          }
          if (
            normalized.includes('/node_modules/firebase/firestore') ||
            normalized.includes('/node_modules/@firebase/firestore')
          ) {
            return 'firebase-firestore';
          }
          if (
            normalized.includes('/node_modules/firebase/app') ||
            normalized.includes('/node_modules/firebase/auth') ||
            normalized.includes('/node_modules/@firebase/app') ||
            normalized.includes('/node_modules/@firebase/auth') ||
            normalized.includes('/node_modules/@firebase/util') ||
            normalized.includes('/node_modules/@firebase/component') ||
            normalized.includes('/node_modules/@firebase/logger')
          ) {
            return 'firebase-auth';
          }
          return undefined;
        },
      },
    },
  },
});
