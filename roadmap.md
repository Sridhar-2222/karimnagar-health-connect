# BharoSearch Health Jobs — Roadmap

- [x] Enable Lovable Cloud and create database schema (`job_roles`, `members`, `jobs`, `applications`, `push_subscriptions`) with strict RLS and 21 seeded healthcare roles
- [x] Generate installable PWA app icons (`public/icon-192.png`, `public/icon-512.png`, `public/apple-touch-icon.png`)
- [x] Configure PWA manifest, push-only service worker, design system (`src/styles.css`), fonts, and root layout (`src/routes/__root.tsx`)
- [x] Build core domain modules: Telugu/English i18n, Karimnagar places + nearest distance, member code generator, device-key helper, preview-only DEMO data, pure Web Crypto Web Push sender
- [x] Build TanStack Start server functions (`src/lib/bharosearch.functions.ts`) with strict device-key verification, privacy rules, push notifications, and PIN-protected admin reads
- [x] Build shared UI components: VoiceInput (mic on every text field), AudioHelp speaker, AppHeader (Telugu/English toggle, speaker, nav), OpeningPage card, JobCard, DemoBar
- [x] Build routes: `/` (Home), `/join`, `/welcome` (Opening Page), `/jobs` (Seeker Board + Availability), `/employer` (Post Job, Applicants, Available Staff), `/admin` (PIN-protected)
- [x] Add unit tests for core rules (member codes, privacy gating, nearest Karimnagar sorting, phone validation, preview detection) and run Vitest
- [x] Verify live preview end-to-end with Playwright (mobile + desktop, register employer, post job, register seeker, apply, verify privacy & Call/WhatsApp, verify DEMO mode, verify `/admin`)
- [ ] User setup: add `ADMIN_PIN`, `VAPID_PUBLIC_KEY`, and `VAPID_PRIVATE_KEY` in Project Settings → Secrets to unlock `/admin` and live Web Push notifications
