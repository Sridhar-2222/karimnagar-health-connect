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
- [x] Replace typed phone join with one-time WhatsApp bot verification, 15-minute polling, and mandatory re-verification for existing members
- [x] Make job and candidate cards anonymous with stable public codes and employer type
- [x] Add employer shortlist and employer-initiated Interested/Accept flows with server-enforced contact reveal, decline actions, and push alerts
- [x] Update preview DEMO, Telugu audio/copy, project notes, and rule tests
- [x] Verify bot polling response, anonymous visibility, both match flows, and existing-member re-verification with temporary browser profiles
- [ ] Live phone confirmation: send a real `JOBS LOGIN <CODE>` to the WhatsApp bot and verify a successful claim; test real push delivery after VAPID setup
- [ ] User setup: add `ADMIN_PIN`, `VAPID_PUBLIC_KEY`, and `VAPID_PRIVATE_KEY` in Project Settings → Secrets to unlock `/admin` and live Web Push notifications
