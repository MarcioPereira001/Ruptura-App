import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

function copyPublicFiltered(srcDir: string, destDir: string, skipBinaries: boolean): void {
  if (!fs.existsSync(srcDir)) return;
  fs.mkdirSync(destDir, { recursive: true });
  for (const entry of fs.readdirSync(srcDir, { withFileTypes: true })) {
    const srcPath = path.join(srcDir, entry.name);
    const destPath = path.join(destDir, entry.name);
    if (entry.isDirectory()) {
      if (skipBinaries && entry.name === 'downloads') continue;
      copyPublicFiltered(srcPath, destPath, skipBinaries);
    } else if (entry.isFile()) {
      if (skipBinaries && /\.(apk|aab)$/i.test(entry.name)) continue;
      fs.copyFileSync(srcPath, destPath);
    }
  }
}

export default defineConfig(({ mode }) => {
  const isCapacitorBuild = mode === 'capacitor' || process.env.CAPACITOR_BUILD === '1';
  const appBuildId =
    process.env.RENDER_GIT_COMMIT?.slice(0, 7) ||
    process.env.APP_BUILD_ID?.trim().slice(0, 32) ||
    'v10-stable';

  return {
    define: {
      __APP_BUILD_ID__: JSON.stringify(appBuildId),
    },
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'ruptura-build-meta-and-mobile-assets',
        closeBundle() {
          const outDir = path.resolve(import.meta.dirname, 'dist');
          fs.mkdirSync(outDir, { recursive: true });
          if (isCapacitorBuild) {
            copyPublicFiltered(path.resolve(import.meta.dirname, 'public'), outDir, true);
          }
          fs.writeFileSync(
            path.join(outDir, 'build-meta.json'),
            JSON.stringify({ buildId: appBuildId }, null, 2),
            'utf-8'
          );
        },
      },
      VitePWA({
        disable: isCapacitorBuild,
        registerType: 'prompt',
        includeAssets: [
          'icon.svg',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
          'push-sw.js',
        ],
        manifest: {
          id: '/',
          name: 'Ruptura — Ritual Matinal, Hábitos & Performance',
          short_name: 'Ruptura',
          description:
            'Guia diário do Protocolo de Ativação (Mente e Corpo), diário pessoal privado, Metas de Ápice e comunidade em tempo real.',
          theme_color: '#0b101b',
          background_color: '#0b101b',
          display: 'standalone',
          display_override: ['window-controls-overlay', 'standalone', 'minimal-ui'],
          orientation: 'any',
          prefer_related_applications: false,
          categories: ['lifestyle', 'productivity', 'health'],
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/pwa-192x192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/pwa-maskable-512x512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        workbox: {
          importScripts: ['/push-sw.js'],
          navigateFallbackDenylist: [/^\/api/, /^\/ws/, /^\/admin/],
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          runtimeCaching: [
            {
              urlPattern: ({ url }) => url.pathname.startsWith('/api/'),
              handler: 'NetworkOnly',
            },
            {
              urlPattern: /^https:\/\/fonts\.googleapis\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'google-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
            {
              urlPattern: /^https:\/\/fonts\.gstatic\.com\/.*/i,
              handler: 'CacheFirst',
              options: {
                cacheName: 'gstatic-fonts-cache',
                expiration: {
                  maxEntries: 10,
                  maxAgeSeconds: 60 * 60 * 24 * 365,
                },
                cacheableResponse: {
                  statuses: [0, 200],
                },
              },
            },
          ],
        },
        devOptions: {
          enabled: true,
        },
      }),
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(import.meta.dirname, '.'),
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'react-dom/client', 'lucide-react', 'motion/react'],
    },
    build: {
      copyPublicDir: !isCapacitorBuild,
      rollupOptions: {
        output: {
          manualChunks(id) {
            const normalized = id.replace(/\\/g, '/');
            if (!normalized.includes('/node_modules/')) return undefined;
            if (
              normalized.includes('/node_modules/react/') ||
              normalized.includes('/node_modules/react-dom/') ||
              normalized.includes('/node_modules/scheduler/')
            ) {
              return 'vendor-react';
            }
            if (normalized.includes('/node_modules/motion') || normalized.includes('/node_modules/framer-motion')) {
              return 'vendor-motion';
            }
            if (normalized.includes('/node_modules/lucide-react/')) {
              return 'vendor-lucide';
            }
            if (normalized.includes('/node_modules/@supabase/')) {
              return 'vendor-supabase';
            }
            if (normalized.includes('/node_modules/@capacitor/')) {
              return 'vendor-capacitor';
            }
            return undefined;
          },
        },
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
