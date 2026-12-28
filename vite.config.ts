import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function localSeasonalHolidaysPlugin(): Plugin {
  return {
    name: 'dompetin-local-seasonal-holidays',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/api/seasonal-holidays', async (_req, res) => {
        try {
          const moduleUrl = pathToFileURL(
            path.resolve(__dirname, 'api/seasonal-holidays.js')
          ).href;
          const mod = (await import(/* @vite-ignore */ moduleUrl)) as {
            resolveDynamicIdulfitriMap: () => Promise<unknown>;
          };
          const payload = await mod.resolveDynamicIdulfitriMap();
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify(payload));
        } catch {
          res.statusCode = 200;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              idulfitriByYear: {},
              source: 'fallback',
              updatedAt: new Date().toISOString(),
            })
          );
        }
      });
    },
  };
}

function precacheServiceWorkerPlugin(): Plugin {
  return {
    name: 'dompetin-sw-precache',
    apply: 'build',
    closeBundle() {
      const distDir = path.resolve(__dirname, 'dist');
      const swPath = path.join(distDir, 'sw.js');
      if (!fs.existsSync(swPath)) return;

      const urls: string[] = [];
      for (const subDir of ['assets', 'fonts']) {
        const dirPath = path.join(distDir, subDir);
        if (!fs.existsSync(dirPath)) continue;
        for (const entry of fs.readdirSync(dirPath)) {
          if (/\.(?:js|css|woff2|webp|svg|png|ico)$/.test(entry)) {
            urls.push(`/${subDir}/${entry}`);
          }
        }
      }

      const raw = fs.readFileSync(swPath, 'utf8');
      const serialized = urls.map((u) => JSON.stringify(u)).join(',\n  ');
      const updated = raw.replace('/* __PRECACHE_URLS__ */', serialized);
      fs.writeFileSync(swPath, updated, 'utf8');
    },
  };
}

export default defineConfig({
  plugins: [react(), localSeasonalHolidaysPlugin(), precacheServiceWorkerPlugin()],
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
