/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Cadence Journal — habits, training and how you felt',
        short_name: 'Cadence',
        description: 'A minimal, private, local-first digital bullet journal.',
        theme_color: '#1e1e2e',
        background_color: '#1e1e2e',
        display: 'standalone',
        icons: [
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
        ],
      },
      workbox: {
        // Cache the app shell + Google Fonts for offline use.
        globPatterns: ['**/*.{js,css,html,svg}'],
        // three.js is 737KB raw — a third of the whole precache — and it is
        // used by exactly one card (the 3D muscle view in Gym). Precaching it
        // charges every user that download on install to serve the minority
        // who open it, which is the opposite of the reason it was made a lazy
        // chunk in the first place: the precache went 2667 → 3426 KiB the
        // moment it was added.
        //
        // Excluded from precache and cached at runtime instead, so the first
        // visit to the card fetches it once and every visit after that works
        // offline. Before that first fetch the card degrades to its muscle
        // list, which is the answer anyway — the body is how you find it on
        // yourself, not the information.
        globIgnores: ['**/three.module-*.js'],
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: { cacheName: 'google-fonts', expiration: { maxEntries: 20 } },
          },
          {
            urlPattern: /\/assets\/three\.module-.*\.js$/,
            handler: 'CacheFirst',
            options: { cacheName: 'three', expiration: { maxEntries: 2 } },
          },
        ],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        // Keep recharts + its d3/victory deps in ONE chunk — splitting them
        // across lazy chunks causes a prod-only cross-chunk init crash
        // ("r is not a function" from RadarChart).
        manualChunks(id) {
          // React's core FIRST, in its own chunk. Without this rule the
          // bundler put `react`, `react-dom` (the small package, not the
          // client) and `react-is` inside the recharts chunk, so every eager
          // chunk imported React from there and the 446 KB chart bundle was
          // `modulepreload`ed on every page, charts or not. Measured
          // 2026-12-12: Today loaded 12 files, 1667 KB, with recharts among
          // them. `clsx` is here for the same reason: `cn()` and recharts both
          // use it, and it too had been packed into the chart chunk.
          if (/node_modules\/(react|react-dom|react-is|scheduler|clsx)\//.test(id)) {
            return 'react'
          }
          if (/node_modules\/(recharts|react-smooth|victory-vendor|d3-|internmap|recharts-scale)/.test(id)) {
            return 'recharts'
          }
          // Icon path data: 152 glyphs at two weights, generated from Phosphor
          // by scripts/build-icons.mjs. It changes only when the vocabulary
          // changes, so it gets its own long-lived chunk rather than
          // invalidating the app bundle on every release.
          if (/src[\\/]components[\\/]icon-paths/.test(id)) {
            return 'icons'
          }
        },
      },
    },
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.ts',
    css: true,
    // `.claude/worktrees/*` are git worktrees other sessions check out inside
    // the repo. Each holds a full second copy of the app, so vitest was
    // discovering both suites and reporting their sum: 743 tests here read as
    // 1474 while a worktree existed, and the number moved whenever an unrelated
    // session added or removed one. A count that changes with what else is
    // checked out is worse than no count — it was quoted in commit messages
    // before anyone noticed. eslint already ignores this path for the same
    // reason (see eslint.config.js).
    // `.vercel/**`: the deploy bundle (`scripts/ship.sh`) holds copies of
    // tests too — 2406 read as 2425 after a deploy.
    exclude: ['**/node_modules/**', '**/dist/**', '.claude/worktrees/**', '.vercel/**'],
  },
})
