# Bharose Health Jobs — Feature Register

Permanent register (owner MASTER DEVELOPMENT INSTRUCTION, 14 Dec 2026, item 6). **Before building anything, look here:
if the function exists, improve it; add a row only for a genuinely different business need.** Update the row in the same
PR that changes the feature.

- **Web app:** this repo (TanStack Start, Lovable), published at https://karimnagar-health-connect.lovable.app.
- **Android app:** `rx-at-your-fingertips/android-health-jobs/` (Capacitor 7 shell, `com.rxfingertip.healthjobs`). It opens the same site, so
  every feature below is the same code, data and login on both. App Links: `rx-at-your-fingertips/docs/launch/ANDROID-APP-LINKS.md`.
- **One backend:** this project's Lovable Cloud database (members, jobs, applications, urgent shifts, chat, ratings, push),
  plus the WhatsApp bot database for login only (`hj_claim_login`, `hj_claim_link`). There is no separate Android database.

Status words: **built** = code on main · **tested** = automated test or recorded check · **live** = on the published site ·
**verified** = checked on the published site or a real phone. Approval: owner-approved design unless noted.

| ID | Feature | Purpose | Where (web) | Android | Backend | Entry → exit | Status |
|---|---|---|---|---|---|---|---|
| HJ-01 | Home | Choose: job, staff, urgent, circles | `routes/index.tsx` | same page | — | `/`, bot button → tiles, circles | built, tested (page walk 14 Dec, local) |
| HJ-02 | Health circles (15 job groups) | Browse jobs by group | `components/HealthCircles.tsx`, `lib/health-circles.ts` | same | `listOpenJobs` | home → `/jobs?group=` | built, tested (unit) |
| HJ-03 | Find jobs list + filter | See open jobs, nearest first when town set | `routes/jobs.tsx` | same | `listOpenJobs` | home / circles / bot → job card | built, tested (unit sort) |
| HJ-04 | Apply to a job | Send application | `routes/jobs.tsx` | same | `applyToJob` | job card → applied | built |
| HJ-05 | Join / profile (seeker, employer) | Sign-up with WhatsApp, town, roles | `routes/join.tsx`, `PlacePicker`, `RoleOptions` | same | `registerMember` | tiles, apply → `/welcome` | built, tested (profile completeness) |
| HJ-06 | WhatsApp login (JOBS LOGIN code) | Prove the number, sign in | `lib/whatsapp-login.functions.ts`, `join.tsx` | same; WhatsApp opens outside the app | `createWhatsAppLogin`, `checkWhatsAppLogin`, bot `hj_claim_login` | join → WhatsApp → back signed in | built, live |
| HJ-07 | One-tap sign-in from the bot (`?wl=`): **the main way in** (owner, 17 Dec) | Arrive signed in from a bot button | `lib/one-tap.ts`, `app-context.tsx`, `claimWhatsAppLink` | same (App Link keeps `?wl=`) | bot `hj_claim_link` | bot button → page signed in | app side built, tested (unit; test site 17 Dec). **Bot side missing**: deployed bot v137 has no button; the code is only in old row v133 (`HJ_ONE_TAP=false`). Change list: INDEPENDENCE-PLAN 12.3 |
| HJ-08 | My card | Member code, share, alerts on/off | `routes/welcome.tsx` | same | `savePushSubscription` | header code button → card | built |
| HJ-09 | Job alerts (web push) | New matching jobs | `lib/web-push.server.ts`, `public/push-sw.js` | web push inside WebView: not verified | `getVapidConfig`, `savePushSubscription` | card → on | built; Android **not verified** |
| HJ-10 | Employer hub | Post jobs, see applicants, candidates | `routes/employer.tsx`, `EmployerPostJobForm`, `EmployerCandidatesTab` | same | `createJob`, `updateJobStatus`, `getEmployerDashboard`, `searchAvailableSeekers`, `sendCandidateInterest`, `updateApplicationStatus` | tile / bot "Post a job" → hub | built |
| HJ-11 | Urgent / today shifts | Same-day staff and availability | `routes/urgent.tsx`, `lib/urgent-chat.functions.ts` | same | `createUrgentShift`, `listUrgentShifts`, `acceptUrgentShift`, `updateUrgentShiftStatus`, `cancelUrgentAssignment`, `updateAvailableToday` | circles "Urgent Shifts" → list | built |
| HJ-12 | Shift rating | Rate after a shift | `components/ShiftRating.tsx`, `ratings.server.ts` | same | `rateUrgentShift` | urgent → rate | built |
| HJ-13 | Matched chat (text + one photo) | Talk after a match; the only photo upload in this app | `components/ChatPanel.tsx`, `matched-chat.server.ts` | same (file picker; camera via picker) | `listChat`, `sendChatMessage`, `setChatBlock`, `reportChat` | match → chat | built |
| HJ-14 | Contact buttons | Call / WhatsApp the other side | `components/ContactButtons.tsx` | leaves the app (dialer, WhatsApp) | — | match → phone | built |
| HJ-15 | Services & Marketing boxes | Non-clinical hospital jobs; referral roles | `components/MoreJobsBoxes.tsx` | same | `listOpenJobs` | home / urgent → `/jobs?role=` | built (owner #2) |
| HJ-16 | Voice input | Speak instead of typing | `components/VoiceInput.tsx` | WebView speech: **not verified** | — | forms | built |
| HJ-17 | Read aloud + language (te/en/hi) | Listen to help; switch language | `AppHeader.tsx`, `lib/i18n*.ts` | same | — | header | built, tested (no Karimnagar scan, languages) |
| HJ-18 | WhatsApp help chip | Ask the bot for help | `components/WhatsAppHelp.tsx`, `lib/bot-contact.ts` | leaves the app | — | jobs/join/urgent/employer → WhatsApp | built, tested (unit) |
| HJ-19 | Apply on WhatsApp (home) | Send resume in chat instead of the form | `routes/index.tsx` (HEALTH JOBS word) | leaves the app | bot | home → WhatsApp | built |
| HJ-20 | WhatsApp proof badge | Shows the number was proved | `WhatsAppProofBadge.tsx`, `whatsapp-proof.functions.ts` | same | `setWhatsAppProofOverride` (admin) | cards | built |
| HJ-21 | Admin (PIN) | Counts, members, chat reports | `routes/admin.tsx`, `AdminExtras.tsx` | same | `getAdminDashboard`, `getAdminChat`, `getAdminExtras` | `/admin` only | built |
| HJ-22 | Preview demo bar | Sample data in the Lovable preview only | `components/DemoBar.tsx`, `lib/demo-data.ts` | never shown (preview only) | — | preview | built; hidden live |
| HJ-23 | Old link `/jobs/health` | Keeps old bot/desk links working | `routes/jobs_.health.tsx` → `/jobs` | same | — | redirect | built (keep while old links exist) |
| HJ-24 | Device capability check | Pick native / browser / WhatsApp per task | `lib/device-caps.ts` (PR #7) | detects the app + plugins | — | not wired yet | built in PR #7, tested (unit) |
| HJ-25 | Android shell + App Links | Install; bot links open the app | rx repo `android-health-jobs/` | debug APK | — | WhatsApp link → app page | built, tested (emulator 14 Dec); real phone **pending** |

## Repeated functions (audit 14 Dec 2026)

Same-name is not proof of duplication: each is compared by purpose, destination, taps and behaviour.

| # | Where | Compared | Decision | Reason / evidence |
|---|---|---|---|---|
| D1 | Home "Today / Urgent shifts" tile vs circles "Urgent Shifts" | Same destination `/urgent`, same purpose, both 1 tap | **RETIRE** the tile, **KEEP** the circles entry | The circles block is the owner-finalized 13 Dec layout. Removed in PR "one entry per function". |
| D2 | Home member card "Jobs" / "Employer hub" button vs the "I want a job" / "I need staff" tiles | Same destination for a signed-in member | **RETIRE** the card button | The tiles already send a complete profile straight to `/jobs` / `/employer`. |
| D3 | Home member card "My card" vs header member-code button | Both `/welcome`, header is on every page | **RETIRE** the home copy | One entry: the header button (every screen). |
| D4 | "I want a job" tile vs circles "Find Jobs" | Tile: visitors → sign-up first; circle: browse first, sign-up when applying | **REVIEW** | Different first step for visitors. Keep both until usage data or the owner's phone test shows one is enough. |
| D5 | Brand title three times (header, headline, circles banner) | Both headline and banner were owner requests | **REVIEW** | Owner asked for each; not removed without the owner. |
| D6 | Home "Apply on WhatsApp" vs WhatsApp help chip | Apply (send resume) vs ask for help | **KEEP** both | Different purpose and bot word. |
| D7 | JOBS LOGIN code vs one-tap `?wl=` | Same purpose (sign in), different start (app vs bot button) | Changed 17 Dec by the owner: **one-tap from the bot is the way in; REMOVE the JOBS LOGIN code** once the bot button works on a real phone | People start in the chatbot, not on an app page. The code flow failed on the phone twice (page not open after WhatsApp). See INDEPENDENCE-PLAN 12. |
| D8 | Services box on home vs on `/urgent` | Same roles, different destination (permanent jobs vs emergency repair) | **KEEP** | Different business purpose (owner #2). |
| D9 | `/jobs/health` vs `/jobs` | Redirect only | **KEEP** (no visible duplicate) | Old links; not a user-visible option. |

**Photo upload:** one implementation (chat photo, HJ-13, single image). No competing upload engines here. The shared
batch-upload architecture (item 5) belongs to the apps that take photos (Pharma); Health Jobs adopts it if it ever
needs more than the chat photo.
