import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        main: 'index.html',
        app: 'app.html',
        admin: 'admin.html',
      },
    },
  },
  plugins: [
    preact(),
    VitePWA({
      registerType: 'autoUpdate',
      workbox: {
        // Las navegaciones con query (p. ej. /app.html?auth=1) deben servirse
        // desde el precache; si no, caen al fallback de index.html (landing)
        // y el botón "Entrar" parece no hacer nada. Ver docs/08-decisions.md.
        ignoreURLParametersMatching: [/.*/],
      },
      manifest: {
        name: 'MiFiado — Cuaderno de fiados',
        short_name: 'MiFiado',
        description: 'Controla quién te debe, cuánto te debe y cuánto te ha pagado.',
        theme_color: '#15803d',
        background_color: '#f8fafc',
        display: 'standalone',
        scope: '/',
        start_url: '/',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
        ],
      },
    }),
  ],
});
