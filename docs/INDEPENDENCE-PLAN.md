# Bharose Health Jobs: independence plan (run with zero Lovable credits)

Status: **PLAN, reviewed (section 10), execution started on the branch.** Nothing in this plan is live. Written 14 Dec 2026 on branch
`claude/project-thread-6wm8mg`. Owner task: "Bharose Health Jobs must function independently even when Lovable has
zero credits."

Words used: **verified** = I read or ran it myself on 14 Dec 2026. **Not verified** = stated by a document or inferred.

## 1. Audit result

| Check | Result |
|---|---|
| GitHub `main` vs latest Lovable version | **Same commit** `09c3b3c` (Lovable `latest_commit_sha` = GitHub `main` head). Verified. Nothing to reconcile. |
| Lovable database | **Paused.** A read returns `503 database_paused`. Verified. Lovable's mail of 14 Dec says the workspace is out of credits and names this project. |
| Size of the app | 8 routes, 31 server functions, 12 tables, 1 database function, 1 private file bucket (`chat-media`). |
| Secrets in the repository or its history | None. Only publishable keys. Verified by a history scan. |
| Repository | Private. No GitHub Actions and no GitHub Pages before this branch. |
| Open work | PR #9 (Android App Links file) is open and targets the Lovable address. |

How the app is built: it is not a plain web page. It is a TanStack Start app. Every read and write goes through
server functions that hold the database's server key; the browser never talks to the database directly. On Lovable
those functions run on Lovable's hosting (a Cloudflare Worker). So "pages stay online" is not enough: with the
database paused, every function fails.

## 2. Every Lovable dependency

| # | Dependency | Where | Needed after the move? | Replacement |
|---|---|---|---|---|
| L1 | Hosting and server runtime (`*.lovable.app`, Cloudflare Worker) | Lovable publish | Yes | Static site on GitHub Pages + one Supabase Edge Function `hj-api` (section 4) |
| L2 | Database (Lovable Cloud, Supabase project `outmzcqcwbykylfuaqlf` behind Lovable's proxy; no dashboard access for the owner) | `.env`, `supabase/config.toml` | Yes | Schema `hj` in the owner's own Supabase project |
| L3 | File storage, private bucket `chat-media` (5 MB limit) | chat photos and voice notes | Yes | Private bucket `hj-chat-media` in the same project |
| L4 | Server secrets kept by Lovable: database server key, `ADMIN_PIN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Lovable Secrets | Yes | Edge Function secrets. The roadmap lists PIN and VAPID as "user setup, not done"; whether they were ever set is not verified (Lovable does not show secret values). |
| L5 | Build preset `@lovable.dev/vite-tanstack-config` | `vite.config.ts` | No | A second config file `vite.independent.config.ts` with the same plugins written out. The Lovable config stays untouched. |
| L6 | Database migrations run by Lovable (`drizzle/`, `LOVABLE_DB_MIGRATION_URL`) | `drizzle.config.ts` | No | `independent/db/schema.sql`, generated from the same files (done, section 6) |
| L7 | Preview helpers: `previewAuthStorage.ts`, `lovable-error-reporting.ts`, preview host check, demo bar | `src/` | No | Harmless outside Lovable (they do nothing when the Lovable editor is absent). Left in place so the Lovable copy keeps working. |
| L8 | Cron secret `LOVABLE_CRON_SECRET` | `cron-auth.ts` | No | Not used by any route. |
| L9 | Supabase sign-in (Auth) | generated middleware | No | The app has no Supabase Auth accounts. Members are rows identified by a device key plus a WhatsApp-proved number. |

Not Lovable, and unchanged by the move: WhatsApp login. `createWhatsAppLogin` / `checkWhatsAppLogin` /
`claimWhatsAppLink` call the bot database (`fsftbvchnifshndssowe`) functions `hj_claim_login` and `hj_claim_link`.

## 3. Recovery of existing records, accounts and files

- **Records (12 tables):** cannot be read while paused. Row counts are unknown. The owner said on 14 Dec that the
  Lovable apps are not in live use, and the README says test records were removed, so the content is probably test
  data. Not verified.
- **Accounts:** there are no passwords or Auth users to recover. A member is re-created by signing in through
  WhatsApp again; the seeker profile the bot holds (`hj_wa_profiles`) is imported again at login. Jobs,
  applications, chat and ratings would be lost unless exported.
- **Files:** chat photos and voice notes are in Lovable's storage and need the backend running to download.
- **Zero-cost way to get everything out:** Lovable's mail of 9 Dec says new credits arrive on **26 Dec 2026**
  (monthly refill of the existing plan). Once the backend runs again, all 12 tables and the bucket can be read
  with Lovable's free read tools and copied to the new home with ids kept. Whether the backend restarts by itself
  on the refill, or the owner must press Resume in Lovable, is not stated in the mail.
- **Faster way (costs money, owner's decision only):** a top-up restarts it at once. Lovable's mail gives 14 days
  from 14 Dec for the automatic restart of this project. Not proposed.
- The bot-side Health Jobs data (`hj_wa_profiles` 1 row, `hj_wa_jobs` 2 rows) is in the owner's own Supabase
  project and is not affected.

## 4. Target architecture

```
Phone browser / Android app
        |
        |  static files (HTML, JS, icons)
        v
GitHub Pages  <--- GitHub Actions builds and deploys on every merge to main
        |
        |  HTTPS, one endpoint, device key in the request body (no cookies)
        v
Supabase Edge Function "hj-api"   (the same 31 server functions, unchanged logic)
        |                    \
        v                     v
schema "hj" (12 tables)     bucket "hj-chat-media"        +  bot functions hj_claim_login / hj_claim_link
        (owner's Supabase project fsftbvchnifshndssowe, the WhatsApp bot project)
```

Decisions and reasons:

1. **Database home: a separate schema `hj` inside the bot's Supabase project.** The owner's Supabase organization
   is on the free plan and already has its two projects (bot, Pharma). A third project means a paid plan. The
   Pharma project must not be touched. The bot project already holds the Health Jobs login functions and the
   WhatsApp-side Health Jobs tables, and it never pauses for inactivity because the bot uses it daily. A separate
   schema keeps the 12 tables away from the 256 tables already in `public` (one name, `push_subscriptions`,
   would collide). Only the server role may enter `hj`; the browser roles get no access at all, which is
   stricter than today.
2. **Server functions: one Edge Function `hj-api`.** The 31 functions keep their code. A small adapter registers
   them by name; the function receives `{ fn, data }` and runs the same validator and handler. No function body
   is rewritten.
3. **Pages: static build on GitHub Pages, deployed by GitHub Actions.** Same pattern as Bharose Pharma, no new
   account, no new bill. The pages call `hj-api` through a thin client with the same function names, so screens
   and components do not change.
4. **Lovable copy stays intact.** All new files are additions (`independent/`, `.github/`, a second Vite config).
   `main` still builds on Lovable. That is the rollback.

What this needs from the owner (each is asked separately, at its step):

- A. Yes to using the bot's Supabase project for the `hj` schema, bucket and function, and one setting there
  (Data API, Exposed schemas, add `hj`).
- B. Yes to making this repository public (GitHub Pages is free only for public repositories on a free GitHub
  account; the Pharma repository is already public). The history holds no secrets (verified).
- C. An admin PIN typed by the owner into the function's secrets (never sent in chat).

Considered and not proposed: Cloudflare Workers (keeps server rendering, but needs a new account and the free
plan's 10 ms processor limit is a risk for server-rendered pages); the Hostinger server (already paid, but adds a
machine to maintain); a third Supabase project (cleanest separation, paid). If B is refused, Cloudflare Pages
(free with private repositories, new account) is the fallback for the static files; nothing else changes.

Known risks:

- R1. The static build of a TanStack Start app (SPA mode, sub-path address, deep links, `?wl=` one-tap link) must
  be proven by a working build before anything else depends on it (phase 2 below). If it fails, fall back to
  Cloudflare Workers with the code as it is.
- R2. `hj-api` runs with the bot project's server key. It is written to touch only schema `hj` and its bucket;
  the supervisor should review that file with this in mind.
- R3. The free plan has no automatic database backups. Section 7 adds a nightly export.
- R4. The free plan's 500,000 function calls a month are shared with the bot. The sign-in page polls every
  3 seconds while open (about 300 calls for a full 15-minute wait). Fine for a pilot; watch at scale.

## 5. Execution plan (each phase ends at a gate)

| Phase | Work | Changes anything live? | Gate |
|---|---|---|---|
| 0 | Audit, this plan, CI that only tests and builds, standalone schema file | No | Done on this branch |
| 1 | Review of this plan | No | Done 14 Dec in the supervisor's place, at the owner's direction (section 10). Not posted to PR #743. |
| 2 | Static build proof: `vite.independent.config.ts`, thin client for the 31 functions, adapter that bundles them into `hj-api`, all on the branch; build artifact checked in CI | No | CI green; R1 settled |
| 3 | Independent backend: apply `independent/db/schema.sql` as one migration (adds schema `hj` only), create bucket `hj-chat-media`, deploy `hj-api`, set secrets | Adds new objects to the bot project; changes nothing existing | Owner yes (A, C) |
| 4 | Test site: deploy the static build to GitHub Pages from the branch by hand; run the full test list (section 6) against the new backend | New address only; the Lovable site and the bot links are untouched | Owner yes (B) |
| 5 | Data copy: after 26 Dec, export the Lovable tables and files, import with ids kept, reset the three code counters | Writes only to `hj` | Owner decides: import, or start clean if it is test data |
| 6 | Cutover: the bot's Health Jobs links and the Android app's start address move to the new site; PR #9 is retargeted | Yes | Owner "go live" + supervisor release approval (bot change goes through the bot repository's review) |
| 7 | Android: new start address, App Links file at the new host, signed build in GitHub Actions | Yes (app update) | Owner yes for signing and release |

## 6. Tests

Already in the repository: 11 test files (rules, routing, languages, sectors, one-tap parsing, profile mapping).
New on this branch: `.github/workflows/independent-ci.yml` runs them and the production build on GitHub's
machines, and applies `independent/db/schema.sql` to a clean PostgreSQL 17 with a check script
(`independent/db/verify.sql`: 12 tables, row security on all, roles seeded, browser roles locked out, and the
one-place urgent shift accepted once and refused the second time).

Phase 4 full list, each run on the new stack with two test phones' worth of browser profiles, records removed
afterwards:

| Area (feature register id) | Functions exercised |
|---|---|
| Registration and profile (HJ-05, HJ-08) | `registerMember`, `getSessionMember`, `updateSeekerAvailability`, `savePushSubscription`, `getVapidConfig` |
| WhatsApp login, code and one-tap (HJ-06, HJ-07) | `createWhatsAppLogin`, `checkWhatsAppLogin`, `claimWhatsAppLink` against the live bot functions; expiry, reuse and wrong-device cases |
| Job posting (HJ-10) | `createJob`, `updateJobStatus`, `getEmployerDashboard` |
| Search (HJ-02, HJ-03, HJ-15) | `listOpenJobs` with group, role and town filters; `searchAvailableSeekers` |
| Applications and matching (HJ-04, HJ-10) | `applyToJob`, `sendCandidateInterest`, `updateApplicationStatus`; names and phones hidden before a match, shown after |
| Employer communication (HJ-13, HJ-14) | `listChat`, `sendChatMessage` (text, photo, voice), `setChatBlock`, `reportChat`; signed file links; read-only after close |
| Urgent shifts and ratings (HJ-11, HJ-12) | `updateAvailableToday`, `createUrgentShift`, `listUrgentShifts`, `acceptUrgentShift` (two seekers racing for one place), `updateUrgentShiftStatus`, `cancelUrgentAssignment`, `rateUrgentShift` |
| Proof gate and admin (HJ-20, HJ-21) | `setWhatsAppProofOverride`, `getAdminDashboard`, `getAdminChat`, `getAdminExtras`; wrong PIN refused |
| Pages (HJ-01, HJ-16 to HJ-19, HJ-23) | Page walk on phone and desktop sizes in Telugu, English and Hindi; old `/jobs/health` link; install as an app; alerts |
| Independence proof | Whole list repeated with the Lovable backend still paused. This is the acceptance test. |

## 7. Rollback and recovery

- Until cutover (phase 6) nothing the public uses changes, so rollback is "stop".
- After cutover: the Lovable site is still published from the same `main`. Pointing the bot links and the app
  back to it is one reviewed change. (It works only while Lovable has credits; it is a fallback, not a plan.)
- Each new piece can be removed alone: the Pages site (turn off), the function (delete), the schema (one
  statement, only after an export).
- Nightly export: `hj-api` gets an admin-only export action; the database's own scheduler calls it each night and
  stores a snapshot in a private bucket `hj-backups`, 14 days kept. Restore is tested once in phase 4.
- The deployed function and site are built from tagged commits; redeploying the previous tag restores the
  previous version.

## 8. Android and WhatsApp

- The Android app is a shell that opens the site (`rx-at-your-fingertips/android-health-jobs/`, per the feature
  register). It needs only its start address changed at cutover, and the App Links file served from the new
  host. On a `github.io` project address the App Links file cannot sit at the host root; verified links need
  either the owner's `github.io` root site or a domain name. Until then links open in the browser and the app
  still works. Native features continue through `src/lib/device-caps.ts` (HJ-24).
- PR #9 says a Bharose signing key was created on 14 Dec with the owner's approval. Where it is kept was not
  visible from this task. Signed builds need it in GitHub Actions secrets, placed by the owner.
- WhatsApp: the bot number, the words it answers and the login functions do not change. One-tap sign-in stays
  off on the bot side as it is today. At cutover the bot's Health Jobs links change address; that is a bot
  repository change and follows that repository's review.

## 9. Limits kept

No second app is created. No existing data is dropped; the Lovable database is only read. Bharose Pharma (its
repository and its Supabase project) is not touched. Nothing is bought.

## 10. Review in the supervisor's place (14 Dec 2026, 23:59 IST)

The owner wrote in the task: "Evoluate and go with execute, behalf of supervisor." This section is Claude's own
review of the plan above. It is **not** a review by the ChatGPT Supervisor, and the plan was not posted to PR #743
(that PR is in the bot repository, which this task could not open).

Verdict: **go ahead**, with these conditions.

1. **Prove the static build first (R1).** No backend object is created until the static build and the function
   bundle pass in CI. If the static build cannot keep every screen and the `?wl=` link, stop and switch the hosting
   to Cloudflare Workers with the code unchanged; the database plan stays the same.
2. **`hj-api` may only reach schema `hj` and its own buckets (R2).** One database client, fixed to schema `hj`,
   in one file. CI fails if any other file creates a client or names another schema or a bucket that does not
   start with `hj-`.
3. **Additive only in the bot project.** One migration that creates schema `hj`; no change to any existing table,
   function, bucket, setting or secret of the bot. The exposed-schemas setting is changed by the owner in the
   dashboard, by adding `hj` to the list already there, never from SQL.
4. **Before the repository is made public:** repeat the secret scan on the final history, and confirm with the
   owner. Verified today: only publishable keys are in the history.
5. **Data copy is time-bound.** Lovable's mail gives 14 days from 14 Dec for the automatic restart, and the credit
   refill is on 26 Dec. Export on 26 or 27 Dec. The acceptance test does not wait for it.
6. **Release gates stay with the owner.** This review covers the plan and work on the branch. Using the bot's
   Supabase project, making the repository public, cutover of the bot links and any Android release each need
   the owner's own yes. Changes inside the bot repository follow that repository's own review.
7. **Evidence for each phase** goes into this file: commit, CI run, and what was tested by hand.

Evidence so far: commit `3d51b3d`, CI run 49360540679: 64 of 64 unit tests pass, the production build succeeds
on GitHub's machines (outside Lovable), and `schema.sql` applies to a clean PostgreSQL 17 and passes
`verify.sql`.
