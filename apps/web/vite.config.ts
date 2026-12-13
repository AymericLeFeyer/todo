import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';
import { vibeDesign } from 'vibe-design/vite';

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Thème posé avant le premier rendu (système, sombre ou clair) ; la clé
    // « todo-theme » garde le choix sur l'appareil.
    vibeDesign({ app: 'todo' }),
    VitePWA({
      strategies: 'injectManifest',
      srcDir: 'src/infrastructure/pwa',
      filename: 'sw.ts',
      registerType: 'autoUpdate',
      injectRegister: null,
      devOptions: { enabled: true, type: 'module' },
      // Polices latines de Vibe Design comprises : hors ligne, l'app garde son allure.
      injectManifest: { globPatterns: ['**/*.{js,css,html,svg,png}', '**/*-latin-*.woff2'] },
      manifest: {
        name: 'Todo',
        short_name: 'Todo',
        description: 'Gestionnaire de tâches local',
        theme_color: '#05080d',
        background_color: '#05080d',
        display: 'standalone',
        orientation: 'portrait',
        // L'app installée (téléphone) s'ouvre sur la liste du jour ; dans un
        // navigateur, l'accueil « / » est le centre de contrôle.
        start_url: '/today',
        scope: '/',
        icons: [
          { src: '/logo.svg', sizes: 'any', type: 'image/svg+xml' },
          { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: '/icons/icon-maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@todo/core': fileURLToPath(new URL('../../packages/core/src/index.ts', import.meta.url)),
    },
  },
  server: {
    host: true,
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:3000', changeOrigin: true },
    },
  },
  build: { outDir: 'dist', sourcemap: true },
});
