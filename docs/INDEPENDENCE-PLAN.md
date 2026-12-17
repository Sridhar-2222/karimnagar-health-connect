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

## 11. Record of what exists (updated 15 Dec 2026)

The owner said yes on 15 Dec to three things: a separate Health Jobs area in the bot's Supabase project, a public repository, and installing the app's packages on the build computer.

| What | State on 15 Dec | Evidence |
|---|---|---|
| Static site, all 8 screens | Builds without the Lovable preset or address | GitHub run 49446216039, job "Independent static site" |
| The app's 31 server functions in one file (`hj-api`) | All 31 run end to end on PostgreSQL 17 behind PostgREST; only schema `hj` and `hj-` buckets are reachable | Same run, job "All 31 server functions on PostgreSQL 17" |
| Schema `hj` in the bot project (`fsftbvchnifshndssowe`) | Created 15 Dec from `independent/db/schema.sql`, empty apart from the 27 job roles | 12 tables, 12 with row security, 70 constraints, 1 policy, 2 functions, 5 triggers, 3 sequences, 55 indexes; seed and function text match the file by md5; browser roles cannot enter the schema |
| Bucket `hj-chat-media` in the bot project | Created 15 Dec, private, 5 MB limit; no storage policy reaches it | Read back from the project |
| Bot project's own objects | Unchanged. Its migration list still has 224 entries: the schema was added without a ledger entry, so the bot's own release process sees no foreign migration | Read back from the project |
| Function `hj-api` in the bot project | Not deployed yet. Its entry file (`independent/api/supabase-function/index.ts`) loads the tested file from this repository by commit id, which needs the repository to be public | — |
| Test site on GitHub Pages | Not published yet. The workflow `independent-pages.yml` publishes only after Pages is switched on | — |

Owner-only steps that this session cannot do (the tools refuse repository and dashboard settings):

1. GitHub: make this repository public.
2. GitHub: Settings > Pages > Source: GitHub Actions.
3. Supabase, bot project: Data API settings > Exposed schemas: add `hj`.
4. Later: type the admin PIN into the function's secrets (name `ADMIN_PIN`).

How to remove the test copy completely: delete function `hj-api`, empty and delete bucket `hj-chat-media`, `DROP SCHEMA hj CASCADE`. Nothing else in the bot project refers to them.

### State on 16 Dec 2026

- Repository is public and GitHub Pages publishes from `main` (workflow `independent-pages.yml`). Pull request 12 added the independent files to `main` (merge `6842485`). The test site is at the repository's GitHub Pages address.
- Function `hj-api` is deployed in the bot project (version 1, loads the tested file by commit `b03d335`).
- Schema `hj` is exposed to the Data API. The owner approved this on 16 Dec and it was done by SQL, not on the dashboard page, so the dashboard's "Exposed schemas" box does not show it:

  ```sql
  alter role authenticator set pgrst.db_schemas = 'public, graphql_public, hj';
  notify pgrst, 'reload config';
  ```

  This role setting takes the place of the dashboard list. If a schema is ever added on the dashboard, add it to this list too. To undo: `alter role authenticator reset pgrst.db_schemas; notify pgrst, 'reload config';`. Checked before the change: no API role can use any other custom schema (`ride` gives no usage to `service_role`, `anon` or `authenticated`), and the last 24 hours of API calls were all to `public`.
- Checked after the change: the test site's job list read a test job from `hj` (row removed again), the join screen made a WhatsApp login code, and the bot's own API calls still answered 200.
- Still open: owner's phone test of WhatsApp sign-in on the test site, `ADMIN_PIN`, the copy of the real data (26 or 27 Dec), the bot's links and the Android address, a host that works with a private repository.
- Supervisor review: on 16 Dec the owner removed the wait for supervisor approval for this work. The owner's own yes is the only approval before go-live.

### Related work by another session

Two open pull requests in this repository, written on 14 Dec for supervisor review 7713799276, cover the data side: #10 (`docs/RECOVERY-PLAN.md`) and #11 (backup and restore rehearsal on synthetic data, and a build for a plain Node server). They are not merged and this branch does not change them.

- They fit together with this plan: this branch gives hosting and a backend with no Lovable part and no new bill; #11 gives the tested method for the copy of the real data on 26 or 27 Dec (one consistent dump, file hashes, owner-held encryption key, fingerprint before and after). The copy should follow #11, loading into schema `hj` instead of `public`.
- One difference to decide before go-live. #10 says the bot's project should not be the default home, because Health Jobs would share the bot's server key and its limits, and prefers an own Supabase project (a paid third project on the present free plan). This branch limits that risk in code (`hj-api` can only use schema `hj` and `hj-` buckets, checked on every change) but does not remove it. The test copy stays in the bot's project, as the owner approved; where the live copy lives is the owner's call at go-live.
- #10 also notes that leaving the lovable.app address signs every member out once (they sign in again through WhatsApp) and that push notifications must be allowed again. Both apply to this plan too.

## 12. Plan to the end (17 Dec 2026, reworked the same evening around the chatbot)

How the work runs from here: the owner approved one end-to-end build of Health Jobs on 17 Dec. Steps are done one after another without a check-in between them. Work stops for the owner's yes only before (1) a database change, (2) anything that costs money, (3) going live.

### 12.1 The owner's rule: people come in through the WhatsApp chatbot

Owner, 17 Dec: a new person will not open an app page. They say hi to the WhatsApp bot, or pick a job there, and enter the app from the bot. That is the only way in that has worked.

So the plan is now:

1. A person says hi (or picks jobs) in the chatbot.
2. The chatbot sends one button, "Bharose Health Jobs".
3. The button opens the app already signed in with that person's WhatsApp number. No code, no going back and forth.

The "JOBS LOGIN" code screen (start on the app page, send a code to the bot, come back) is not the way in any more. It failed on the owner's phone on 16 and 17 Dec: the message reached the bot, the bot said "login done", but the page was not open on the screen afterwards, so nobody was signed in. It is removed once the chatbot button works on a real phone (step 4 below), so that there is one way in and not two.

### 12.2 Where each side stands (checked 17 Dec)

App side: ready.

- A link from the bot carries `?wl=<24-character secret>`. Any screen takes it (`src/lib/app-context.tsx`), removes it from the address at once and trades it once for a sign-in (`claimWhatsAppLink`, which asks the bot function `hj_claim_link`).
- Checked on the test site on 17 Dec with a made-up secret: `…/karimnagar-health-connect/jobs?wl=…` opened the jobs screen, the secret left the address, the test site's function was called and the bot's `hj_claim_link` answered (200, "no such link", nothing written). Every screen has its own file on the test site, so a bot link can open any screen directly.
- Not yet checked: a real link, because making one writes a row in the bot's table and makes a member (a database change, the owner's yes first).

Bot side: the deployed bot (code row `v137_b64`, loader function `smooth-responder` v199, read on 17 Dec, nothing changed) sends **no** button to the Health Jobs app.

- The hi list has no Health Jobs row.
- The word JOBS leads to a chat flow, or to a button for the Fingertip app, not Health Jobs.
- HEALTH JOBS / RESUME opens the job-card form inside the chat.
- "JOBS LOGIN <code>" gets the reply "Logged in. Go back to the Health Jobs page now." for any 10-character code. The bot checks nothing at that point; only the page can finish the sign-in.
- The one-tap code (`loginLink`, the "Bharose Health Jobs" button, switch `HJ_ONE_TAP`) is only in the older code row `v133_b64`, where the switch was off. It was taken out afterwards. So this is "bring that code back, switched on", not "flip a switch".
- The database part is already there and needs no change: `hj_login_link(number, name, role)` makes the secret (24 characters, works once, 15 minutes, at most 20 an hour per number, roles `seeker` and `employer`, callable by the bot only) and `hj_claim_link(code)` checks it.

### 12.3 What has to change in the bot (the bot's own repository; this work cannot open it)

In plain words, then the technical name.

1. **Bring back the "Bharose Health Jobs" button.** The code is in the old row `v133_b64`: `loginLink`, the link builder (adds `/jobs`, `/jobs?role=…` or `/jobs?group=…`, then `wl=<secret>`), the button sender, the trigger words and the `hm.r.health` row.
2. **Make a fresh sign-in secret every time the button is sent**, for the number the bot is talking to: call `hj_login_link` just before sending. Switch it on (`HJ_ONE_TAP`), best read from a setting so that it can be switched off without a new release. If making the secret fails, send the button without it; the person then lands on the jobs screen not signed in.
3. **Read the app's address from the setting `HJ_APP_URL`** (the code already has this name, but nothing uses it today). Test value: `https://sridhar-2222.github.io/karimnagar-health-connect`. The bot adds `/jobs` itself. The old Lovable address must not stay as the fallback.
4. **Add the ways in for a new person:** a "Health Jobs" row in the hi list; the button when the person picks "I want a job" (`hm.r.job`, `ent.j.s`: role `seeker`) or "I need staff" (`ent.j.e`: role `employer`); and after the job card is saved and after APPLY.
5. **Stop the "JOBS LOGIN" reply from saying "Logged in".** While the code screen still exists the reply should send the button instead; after the code screen is removed (step 4 below) the handler goes too.
6. **Test first with the owner's number only.** Until go-live, the new button goes only to the owner's test number(s); everyone else keeps today's answers. At go-live the limit is lifted.
7. **Release and way back:** new code row (for example `v138_b64`), loader pointed at it with the new hash. Way back: point the loader at `v137_b64` again.

Open point for the bot work (the reason the register calls for a "security rework"): a forwarded button signs in whoever taps it first. The limits are one use and 15 minutes. Pharma added a PIN the person sets (bot-gateway action "signin-link", Pharma pull request 43). For Health Jobs the proposal is no PIN for opening and browsing, because the owner wants the fewest steps for a new person; if a PIN is wanted later, the same Pharma pattern fits.

### 12.4 Steps left, in order

| # | Step | Needs the owner's yes? | State |
|---|---|---|---|
| 1 | App takes the bot's link on any screen of the test site | No | Done, checked 17 Dec with a made-up secret |
| 2 | Walk every screen on the test site with signed-in test members (one test sign-in link, a test seeker, a test employer, test jobs): join, post a job, search, apply, urgent shift and chat, my card, admin | Yes, once: test rows are a database change. They are deleted before the real data comes | Open |
| 3 | Bot change of 12.3, shown to the owner's number only, then the owner's phone test: say hi, tap the button, the app opens signed in | Bot repository work, with its own release approval | Open, not reachable from this work |
| 4 | After step 3 works on the phone: the Join screen for a person who is not signed in becomes one button, "Open WhatsApp"; the "JOBS LOGIN" code screen and its functions are removed (feature HJ-06) | No (test site only) | Open |
| 5 | Owner types the admin PIN into the function's secrets (`ADMIN_PIN`) | Owner's own step | Open |
| 6 | Copy the real data from the Lovable database into schema `hj` (method of `docs/REHEARSAL.md`: one dump, file hashes, counts before and after) | Yes (database change). Possible from 26 Dec, when Lovable can be read again | Open |
| 7 | Nightly backup of schema `hj` and the files bucket | Yes (database access; storage place must be free) | Open |
| 8 | Final address for the app: a free host that also works with a private repository, or the owner's own domain | Yes if it costs anything | Open |
| 9 | Go live: the bot button goes to everyone and points to the final address, the Android app address and the published site point there too | Yes (go-live) | Open |
| 10 | Signed Android build on the new address | Owner's signing key; store account is the owner's | Open (key work is in pull request 14) |
| 11 | Keep the Lovable copy untouched for 30 days as the way back, then decide | Yes before anything is removed | Open |

Way back at every step: the Lovable app and its database are not changed by any step before 9. After go-live, pointing the bot's button back to the old address (setting `HJ_APP_URL`) is the way back (section 7).
