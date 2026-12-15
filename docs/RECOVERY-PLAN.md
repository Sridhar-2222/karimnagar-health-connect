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
| Identity / sign-in | **No Supabase Auth passwords.** Members are recognised by a device key kept in the browser's `localStorage` (`members.device_key_hash` holds its sha256), plus WhatsApp login challenges through the bot project RPCs `hj_claim_login` / `hj_claim_link` | Rows move with `members`; there is no password migration. Check the `auth.users` row count at diagnosis (template auth middleware exists) | Two cases: **(a) backend moves, web address stays the same:** the phone keeps its device key, so members stay signed in, provided `members` moves intact. **(b) web address changes:** the browser has no device key on the new origin, so **everyone is signed out** and signs in again through WhatsApp (§5.3). Case (b) applies whenever Health Jobs leaves the lovable.app address |
| Storage | Private bucket `chat-media` (chat photos; signed URLs, 1 h) | Copy objects with their paths; recreate the bucket as private | Object count and bytes must match |
| Secrets (server) | `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PIN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` | Set again on the new host by the owner (never in chat) | **Keep the same VAPID keys**, or every push subscription breaks |
| Scheduled tasks | None found in source or migrations | Confirm `cron.job` is empty at diagnosis | — |
| Bot project trust | Server calls `fsftbvchnifshndssowe` RPCs `hj_claim_login` and `hj_claim_link` (WhatsApp sign-in from the bot) | The URLs are fixed in code, so a Health Jobs move does not change them. The RPCs are called with the bot project's **publishable** key, so their own checks must be verified (§5.5) | The bot DB is production for the WhatsApp bot. Its CI allowlist issue with `hj_claim_link` is still open |
| Hosting | Front end + server functions (TanStack Start) on Lovable; canonical URL is a **Lovable subdomain** | See §5 | A Lovable subdomain cannot be pointed elsewhere |

## 3. Backup: blocker first
- **Blocker:** a paused database cannot be read, so nothing can be exported until it is running again.
- **Only the owner can unblock it:** Lovable → project → Cloud. Restore it if it is an inactivity pause. If the message says usage or billing, that is a spending decision for the owner.
- **Once it is readable**, run these read-only steps in this order. The method is rehearsed end to end on synthetic data in `scripts/rehearsal/rehearse.sh` (`docs/REHEARSAL.md`, PR "portable build and rehearsal").
  0. **Gate: confirm real export access before promising any recovery.**
     - Lovable Cloud may not give a direct Postgres connection, a `pg_dump`-capable role or Storage export rights.
     - Once the database is readable, check read-only which paths actually exist:
       - (a) a direct connection string with a role that can read all 12 tables and their sequences;
       - (b) the Lovable connector's read-only query only, which gives no `pg_dump`, so it is a weaker path: per-table export inside one `REPEATABLE READ` transaction, if the connector allows that;
       - (c) Storage download rights for `chat-media`.
     - **Both are required where media exists.** A recovery needs a database path ((a), or (b) as the weaker option) **and** (c) Storage download rights for `chat-media`, because `chat_messages.media_path` points at those objects. Either one alone is **not** a recovery: the database without its objects leaves broken photo and voice messages, and objects without the database have nothing to point at them. If `chat_messages` has no `media_path` rows at diagnosis, (c) is not needed, and that must be shown by a count.
     - Until the required paths are confirmed, "backup" means only what they can produce. Nothing here is promised.
  1. **Consistent snapshot, not per-table CSVs.** One `pg_dump -Fc --serializable-deferrable` reads **all table rows** at one instant, so foreign keys between tables match.
     - **Sequences are not part of that snapshot.** `pg_dump` reads each sequence's current value, and `nextval` is not transactional. So a dumped sequence value can be **higher** than the highest number in the dumped rows, which leaves gaps but no collisions. It is never guaranteed to equal it.
     - Also record a `verify.sql` fingerprint: rows and md5 per table, sequences, constraint definitions, RLS, policies, grants, owners, functions, triggers and indexes.
  2. **Storage bytes, not just a list.** Export every `chat-media` object. Write a per-object SHA-256 manifest, and check that every `chat_messages.media_path` has an object.
  3. **Owner-controlled encryption.** The owner runs `age-keygen` on their own device and shares only the public `age1…` line. Every file is encrypted to that key, with a `SHA256SUMS` over the ciphertexts. The private key and the bundle never go into a repository, chat or cloud session, because the data includes applicants' personal details.
  4. **Restore verification before relying on it.** Restore from the encrypted files only, into a throwaway database. Check SHA256SUMS, run `pg_restore --single-transaction --exit-on-error` and check the object hashes. The fingerprint must be byte-identical. Run the post-restore checks: sequences continue, `accept_urgent_shift` works, foreign keys are enforced. A backup counts only after this passes.
  5. Roles are not in `pg_dump`. The target must have `anon`, `authenticated` and `service_role`.
  6. **What the snapshot does and does not make atomic.** `pg_dump` sees all tables at one instant, so foreign keys between tables match. It does **not** make three other things atomic with that instant:
     - storage objects, which are exported by a separate tool at another time;
     - writes that land after the snapshot;
     - sequence values: they are read outside the snapshot (see point 1), so they can be ahead of the dumped rows, and the live value keeps moving after the dump.

     So the **final** export for a cutover needs one of:
     - (a) **write freeze**: put the app in read-only mode, wait for in-flight requests, dump, export storage, fingerprint, and only then switch;
     - (b) **reconcile**: after the storage export, compare the object list with every `media_path` (in both directions), compare the fingerprint of the dump with a fresh one taken afterwards, and re-export whatever changed.

     A backup taken for safety only, with no cutover, may use (b).
  7. **Restoring with the owner's key happens only where the owner is in control.** That means the owner's own computer, or a staging project the owner controls, with the owner present. The private key is never given to a cloud session, a freelancer or a repository. A session may run the restore steps there only if the owner is the one who decrypts.

## 4. Where the backend could live (compare; no cost assumed zero)
| Option | Security | Cost | Notes |
|---|---|---|---|
| **A. Restore in place (Lovable Cloud)** | as today | free if it is an inactivity pause; usage-based if over limits | **Recovery only, not independence.** It may pause again |
| **B. Own isolated Supabase project** | best: own keys, own RLS, its own outage | free tier only if the org has a free slot (today the org has 2 projects; the free limit is usually 2 active), else about US$10–25 a month | cleanest independence |
| **C. Inside the bot production project** | weaker: shares the service key and failure domain with the live WhatsApp bot, and an HJ bug could touch bot data | no new project | **Not by default** (supervisor). Only with owner acceptance of the shared risk |
| **D. Pause an idle project and use its slot for B** | as B | free | needs an idle project. Today both projects are live (bot and Pharma), so none is idle |

Recommendation: **A now** to stop the outage and take the backup. Then **B** when the owner accepts the cost (or a slot frees up), with C only as an explicitly accepted fallback.

## 5. Independent hosting: what "no runtime Lovable dependency" needs
1. **Canonical URL.** `karimnagar-health-connect.lovable.app` belongs to Lovable and cannot be moved, so independence needs a domain the owner controls.
   - **First check** whether the owner already owns a domain (for example one used for another app) and use a subdomain such as `jobs.<domain>`.
   - Buy one only if none exists. That costs about ₹800–1,500 a year and is the owner's decision.
2. **Front end + server functions.**
   - The same code builds for a plain Node server with `NITRO_PRESET=node-server npx vite build`, with no code change. Lovable's own build ignores that variable. This was checked locally only (see `docs/REHEARSAL.md` §2).
   - **Not proven yet:** which host runs it in production, what it costs, behaviour under load, and web push from the new host. Do not choose or pay for a host until a staging run proves these.
3. **Changing origin signs everyone out.**
   - The device key is kept in `localStorage` (`src/lib/client-session.ts`), and browsers keep `localStorage` per origin. On a new domain every member starts with no device key, so they are signed out.
   - Design: members sign in again with the existing WhatsApp login challenge, which is already the normal sign-in, so no new mechanism is needed.
   - Before cutover, show a notice on the old origin: "we are moving, sign in again on the new address".
   - Do not move device keys through URLs or QR codes.
4. **Push subscriptions belong to the old origin.**
   - The service worker and `PushManager` subscription are registered per origin, so the new origin has none. Members must allow notifications again on the new domain.
   - Keep the same `VAPID_*` keys so that old subscriptions still deliver during the overlap.
   - Rows in `push_subscriptions` whose endpoint returns 404/410 must be disabled, not deleted.
   - Expect fewer push recipients until members come back.
5. **Bot RPC trust (verify before cutover).**
   - The server calls `fsftbvchnifshndssowe` `hj_claim_login` / `hj_claim_link` with the bot project's **publishable** key (`src/lib/whatsapp-login.functions.ts`). Anyone holding that public key can reach the RPC, so it is only as safe as its own checks.
   - Before cutover, read those functions read-only and confirm: the code is single-use, it expires, it is bound to the device key hash and role, and it returns no phone number to a caller who does not hold the code.
   - **One-tap login (`?wl=`) stays disabled** until a separate security review approves it.
   - Moving Health Jobs does not change these URLs.
6. **Android App Links:** `assetlinks.json` (PR #9) must be served on the new domain too, and the Android shell's host must be updated in the APK registry.
7. **Bot links:** the bot's Health Jobs URLs change from lovable.app to the new domain in a reviewed bot release.

## 6. Staging plan (no production changes)
1. Owner restores (A) → read-only diagnosis and encrypted backup (§3) → restore rehearsal locally.
2. Staging: a local Supabase stack in CI first (no cost; see `docs/REHEARSAL.md` §4 in PR #11), then an isolated project (B) only if the owner approves its cost. Load it from the rehearsal bundle. Run the app from a branch against staging and test sign-in, jobs, apply, urgent shifts, chat photo and push. **Also verify in staging:**
   - **storage is really private**: the `chat-media` bucket is private; anon and authenticated cannot list or read objects without a signed URL; signed URLs expire (1 h); a path from another conversation is refused;
   - **RPC security**: `hj_claim_login` / `hj_claim_link` codes are single-use, expire, are bound to device and role, and leak no phone number to a caller without the code;
   - the `SET ROLE` permission matrix from `scripts/rehearsal/permissions.sql` passes on the staging database itself.
3. Reviewed PR: backend URL and keys come from environment only, with no Lovable-specific code at runtime.
4. Cutover (needs owner + supervisor approval):
   1. freeze writes briefly;
   2. take a final delta export and load it;
   3. switch DNS;
   4. watch for 24 h.
5. **Rollback is not just DNS.**
   - Once the new backend has taken writes, pointing DNS back to Lovable silently loses them. Rollback therefore needs one of:
     - (a) **read-only freeze plus a reverse delta**: the new site goes read-only, then every change since cutover is copied back to the old backend and verified with the same fingerprint, and only then is DNS switched back;
     - (b) a no-write rollback window (for example the first hour with writes frozen).
   - **A reverse delta must include deletes and updates, not only new rows.** Timestamps are not enough:
     - `chat_messages`, `member_blocks`, `reports`, `shift_ratings` and `push_subscriptions` have no `updated_at`;
     - `push_subscriptions.enabled` and `whatsapp_login_challenges.consumed_at` change in place;
     - unblocking deletes rows.
   - So compute the delta by **primary-key comparison**: md5 of each row per id in the cutover snapshot versus now, which gives inserts, updates and deletes per table. Or install an **audit trigger** (insert, update and delete log) on every table at cutover, and replay it.
   - Storage objects added or deleted since cutover go back the same way.
   - Members also lose their sign-in again on the origin change (§5.3), so plan the rollback notice too.
   - The Lovable data stays untouched until the owner decides. Delete nothing for at least 30 days.

## 7. Owner actions needed
- Open Lovable → Health Jobs → Cloud and report the exact message (paused for inactivity, usage or billing). Restore only if it is free, or say "approve" for a cost.
- Later: decide on a domain and on option B's cost.
