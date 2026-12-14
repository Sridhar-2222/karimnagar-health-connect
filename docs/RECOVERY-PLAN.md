# Health Jobs: backend recovery and independence plan (PLAN ONLY)

Written 14 Dec 2026 for supervisor review 7713799276 (#743 in rx-at-your-fingertips).
**Status: plan and read-only diagnosis only. No production SQL, no data export, no spending, no cutover, and no duplicate app.**

Source inventoried: `Sridhar-2222/karimnagar-health-connect` `main` = `09c3b3cede308ed82eb68fe0ac3bbe11fc0521ff`.

## 1. What is known (read-only)
| Item | Finding | How |
|---|---|---|
| Front end | `/`, `/jobs` and `/urgent` return 200 at karimnagar-health-connect.lovable.app | curl, 14 Dec |
| Backend | Lovable Cloud (Supabase) project `outmzcqcwbykylfuaqlf`, reached through `c--44ddd731-…-prod.lovable.cloud` | `.env`, `supabase/config.toml` |
| Database state | Supervisor got **503 `database_paused`** on a read-only query. Lovable `get_database_status` says `enabled: true` (does not show paused). This session cannot reach the backend host (proxy). | supervisor + Lovable connector |
| Effect | Pages load, but anything that reads or writes data (jobs list, apply, urgent shifts, chat, sign-in) fails while paused. **To verify on a phone.** | inference |

## 2. Dependency matrix (from source at 09c3b3ce)
| Area | What exists | Moves how | Risk |
|---|---|---|---|
| Tables (12) | applications, chat_messages, job_roles, jobs, member_blocks, members, push_subscriptions, reports, shift_ratings, urgent_assignments, urgent_shifts, whatsapp_login_challenges | Recreate schema from `drizzle/migrations/0000–0004`, then load data | Lovable may have changes outside these migrations: **diff the live schema before export** |
| Sequences (3) | e.g. `member_public_seq`, `job_public_seq` (public member/job numbers) | `setval` to the exported current value | Duplicate public numbers if forgotten |
| Functions (2) | `accept_urgent_shift`, `set_updated_at` | Come with the migrations | — |
| Triggers (5) | `*_set_updated_at` on applications, jobs, members, urgent_assignments, urgent_shifts | Come with the migrations | — |
| RLS / grants | RLS enabled on 12 tables; grants mostly to `service_role` (server functions use the service key); `job_roles` readable by anon | Come with the migrations; **verify live policies match** | Live drift |
| Identity / sign-in | **No Supabase Auth passwords.** Members are recognised by a device key (`members.device_key_hash`, sha256) plus WhatsApp login challenges, and through the bot project RPCs `hj_claim_login` / `hj_claim_link` | Rows move with `members`; no password migration. Check `auth.users` row count at diagnosis (template auth middleware exists) | Changing the backend URL keeps the device key in the phone, so members stay signed in **only if** `members` moves intact |
| Storage | Private bucket `chat-media` (chat photos; signed URLs, 1 h) | Copy objects with their paths; recreate the bucket as private | Object count and bytes must match |
| Secrets (server) | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PIN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Set again on the new host by the owner (never in chat) | **Keep the same VAPID keys**, or every push subscription breaks |
| Scheduled tasks | None found in source or migrations | Confirm `cron.job` is empty at diagnosis | — |
| Bot project trust | Server calls `fsftbvchnifshndssowe` RPCs `hj_claim_login` and `hj_claim_link` (WhatsApp sign-in from the bot) | Unchanged by a move: the URLs are fixed in code | The bot DB is production for the WhatsApp bot. Its CI allowlist issue with `hj_claim_link` is still open |
| Hosting | Front end + server functions (TanStack Start) on Lovable; canonical URL is a **Lovable subdomain** | See §5 | A Lovable subdomain cannot be pointed elsewhere |

## 3. Backup: blocker first
- **Blocker:** a paused database cannot be read, so nothing can be exported until it is running again.
- **Only the owner can unblock it:** Lovable → project → Cloud. Restore if it is an inactivity pause; if it says usage or billing, that is a spending decision.
- **Once it is readable**, run read-only steps in this order:
  1. Schema snapshot (`pg_dump --schema-only`, or the information_schema plus `pg_policies` listing) and a diff against the migrations.
  2. Data: every table as CSV, plus sequence values and `auth.users` count, and storage object list with sizes.
  3. **Encrypt** the bundle with `age` (or 7-Zip AES-256) using a passphrase only the owner keeps, and write a `SHA256SUMS` file. The bundle goes to the owner's private storage only, **never into a repository** (applicant personal data).
  4. **Restore rehearsal:** load the bundle into a throwaway local Postgres/Supabase (Docker). Compare row counts, sequence values, object counts and sha256 of the exports, then run the app's tests against it.

## 4. Where the backend could live (compare; no cost assumed zero)
| Option | Security | Cost | Notes |
|---|---|---|---|
| **A. Restore in place (Lovable Cloud)** | as today | free if it is an inactivity pause; usage-based if over limits | **Recovery only, not independence.** It may pause again |
| **B. Own isolated Supabase project** | best: own keys, own RLS, its own outage | free tier only if the org has a free slot (today the org has 2 projects; the free limit is usually 2 active), else about US$10–25 a month | cleanest independence |
| **C. Inside the bot production project** | weaker: shares the service key and failure domain with the live WhatsApp bot, and an HJ bug could touch bot data | no new project | **Not by default** (supervisor). Only with owner acceptance of the shared risk |
| **D. Pause an idle project and use its slot for B** | as B | free | needs an idle project. Today both projects are live (bot and Pharma), so none is idle |

Recommendation: **A now** to stop the outage and take the backup. Then **B** when the owner accepts the cost (or a slot frees up), with C only as an explicitly accepted fallback.

## 5. Independent hosting: what "no runtime Lovable dependency" needs
1. **Canonical URL:** `karimnagar-health-connect.lovable.app` belongs to Lovable and cannot be moved. Independence needs an **owner-owned domain** (about ₹800–1,500 a year, owner's decision), for example `jobs.<domain>`. Lovable is pointed at it first, so the later cutover is only a DNS change.
2. **Front end + server functions:** build `bun run build` (TanStack Start output) and host it on a Node/Workers host such as Cloudflare Workers, whose free tier fits. Set the secrets from §2 there.
3. **Android App Links:** `assetlinks.json` (PR #9) must be served on the new domain too, and the Android shell's host updated in the APK registry.
4. **Bot links:** the bot's Health Jobs URLs change from lovable.app to the new domain in a reviewed bot release.

## 6. Staging plan (no production changes)
1. Owner restores (A) → read-only diagnosis and encrypted backup (§3) → restore rehearsal locally.
2. Staging: new isolated project (B) or local Supabase, loaded from the rehearsal bundle. Run the app from a branch against staging and test sign-in, jobs, apply, urgent shifts, chat photo and push.
3. Reviewed PR: backend URL and keys come from environment only, with no Lovable-specific code at runtime.
4. Cutover (needs owner + supervisor approval):
   1. freeze writes briefly;
   2. take a final delta export and load it;
   3. switch DNS;
   4. watch for 24 h.
5. **Rollback:** switch DNS back to Lovable. The Lovable data stays untouched until the owner decides; delete nothing for at least 30 days.

## 7. Owner actions needed
- Open Lovable → Health Jobs → Cloud and report the exact message (paused for inactivity, usage or billing). Restore only if it is free, or say "approve" for a cost.
- Later: decide on a domain and on option B's cost.
