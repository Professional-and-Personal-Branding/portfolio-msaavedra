/// <reference types="vitest/config" />
import { resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: [
      { find: '@', replacement: resolve(import.meta.dirname, 'src') },
      // D2 de `enforce-strict-site-csp`: los estilos de Radix (bloqueo de desplazamiento) van en hojas
      // construidas y no en un `<style>`. Coincidencia exacta: no toca `react-style-singleton/...`.
      {
        find: /^react-style-singleton$/,
        replacement: resolve(import.meta.dirname, 'src/shared/lib/style-singleton.ts'),
      },
    ],
  },
  server: {
    port: 5173,
    proxy: {
      // En desarrollo el backend corre en 3300 (ver backend/.env); VITE_API_URL queda vacío.
      '/api': {
        target: process.env.VITE_PROXY_TARGET ?? 'http://localhost:3300',
        changeOrigin: true,
      },
    },
  },
  build: {
    // Política de navegadores (CLAUDE.md, `adopt-browser-support-policy`): Baseline Widely available. Es el valor por
    // defecto de Vite 8, escrito para que un cambio de default en otra major no pase inadvertido.
    target: 'baseline-widely-available',
    // Nunca incrusta una fuente como `data:` (D6 de `enforce-strict-site-csp`): `font-src 'self'` la bloquearía.
    // Para el resto de los assets, `undefined` deja el criterio por defecto de Vite (4 KiB).
    assetsInlineLimit: (filePath) => (/\.woff2?$/i.test(filePath) ? false : undefined),
    rollupOptions: {
      output: {
        // Un solo chunk de arranque (D4 de `improve-mobile-performance`): todo lo que el entry importa de
        // forma estática va en `app`; los `import()` (panel, menús, animación) siguen en sus chunks.
        codeSplitting: { groups: [{ name: 'app', tags: ['$initial'] }] },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.{spec,test}.{ts,tsx}'],
    css: false,
    // D7 de `polish-views-updated-at-and-builder`: en frío (tras un build, con el disco sin caché) los tests largos
    // con `userEvent` del panel superan los 5 s por defecto. Solo cubre el tiempo del test y de los hooks: el
    // `asyncUtilTimeout` de `src/test/setup.ts` sigue en 1 s, así que un `findBy` lento de verdad sigue fallando.
    testTimeout: 15_000,
    hookTimeout: 30_000,
    env: {
      // Rutas absolutas para fetch en Node; MSW intercepta este host.
      VITE_API_URL: 'http://api.test',
    },
  },
});
