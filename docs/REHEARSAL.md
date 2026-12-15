# Health Jobs: portable build and backup/restore rehearsal

Status: **local rehearsal only, synthetic data.** Nothing here touched the live
Lovable Cloud database, Supabase, Lovable publishing, DNS or any paid service.
Nothing was deployed or merged. Plan reference: `docs/RECOVERY-PLAN.md` (PR #10).

## 1. Backup/restore rehearsal: `scripts/rehearsal/rehearse.sh`

Run it as a normal user (Postgres refuses root):

```
bash scripts/rehearsal/rehearse.sh                     # normal user
sudo -u postgres bash scripts/rehearsal/rehearse.sh    # if you are root
```

It needs the Postgres 16 server binaries, `age`, `age-keygen`, `sha256sum` and `tar`.
It makes a throwaway Postgres in a temp folder. That Postgres listens on a Unix
socket only, with no TCP. The script prints `RESULT: PASS` or `RESULT: FAIL`.

| Step | What it proves |
|---|---|
| 1–2 | Exactly 5 migrations (0000–0004) apply on plain Postgres 16, using NOLOGIN stand-ins for `anon`, `authenticated` and `service_role` (BYPASSRLS). The migrations need no `auth` or `storage` schema. **Explicit expected counts:** 12 tables, 12 with RLS, 70 constraints, 1 policy, 2 functions, 5 triggers, 3 sequences, 55 indexes, 27 job roles. Checked on the source and on the restore. |
| 3 | Synthetic fixtures cover all 12 tables, all 3 sequences and the real `accept_urgent_shift`. There are 2 synthetic storage objects. Each `media_path` must be a safe relative path: parts start with a letter or digit, with no `..`, absolute path, empty part, hidden part or backslash. Bad examples are refused. |
| 4 | `pg_dump -Fc --serializable-deferrable` takes the snapshot. Objects go into a deterministic tar plus a SHA-256 manifest. |
| 5 | `age` encrypts to a public key, and `SHA256SUMS` covers the ciphertexts. |
| 6 | Tamper checks: every bit of one byte is flipped at fixed offsets 0, 40, 200, the middle and the last byte. Each copy is checked to really differ, and each one is refused by age. SHA256SUMS also refuses a tampered file, and a wrong key is refused. |
| 7 | Restore uses only the encrypted files, with `pg_restore --single-transaction --exit-on-error`. Before extraction the archive may hold only plain files and folders with safe names. Extraction uses `--no-same-owner --no-same-permissions`. Negative control: archives with a symlink, `../` or an absolute name are refused. |
| 8 | The fingerprint (`verify.sql`) is byte-identical on the restore. It covers rows and md5 per table, columns with types and defaults, sequences (last_value **and is_called** read from the sequence itself; type, start, increment, **min, max, cache, cycle**, owner), **owners** of the schema, tables, sequences and functions, **API role attributes and memberships**, **default ACLs**, constraint **definitions** with validation, RLS and FORCE, policies with **USING / WITH CHECK**, table ACLs **including PUBLIC**, **column grants**, schema grants, functions (SECURITY DEFINER, volatility, **config/search_path**, ACL, **md5 of the full definition**), **trigger definitions** and enabled state, **index definitions**, and comments. |
| 8b | 27 negative controls, each applied to a copy of the restore, must change the fingerprint: row, policy roles, policy USING, RLS off, table grant, PUBLIC grant, column grant, schema CREATE grant, function body, SECURITY INVOKER, function search_path reset, function EXECUTE to anon, weaker CHECK with the same name, NOT VALID constraint, column default, disabled trigger, changed index, sequence is_called, sequence value, sequence CACHE / MAXVALUE / CYCLE, table owner, function owner, default ACL, API role membership (`GRANT service_role TO anon`), API role attribute (`authenticated BYPASSRLS`). Role changes are cluster-wide, so each one is undone at once, and the restored fingerprint is re-checked unchanged afterwards. |
| 8c | **Real permissions with `SET ROLE`**: exactly 139 checks, including INSERT / UPDATE / DELETE / TRUNCATE denied for anon and authenticated on all 11 private tables. `anon`/`authenticated` can SELECT `job_roles` only. Every other table, writes, sequence use, `accept_urgent_shift` and CREATE in public are all denied. `service_role` can read all 12 tables, insert and run the function. A granted role without BYPASSRLS sees 0 rows. Negative control: the widened table grant and the widened function grant from 8b each make this check fail with `PERMISSION MISMATCH`. |
| 10 | **Rollback, redesigned after review 7719443365, with no replica mode and no row-by-row delta.** Two copies of the restore stand for "old" (at cutover) and "new" (after it). "New" gets synthetic writes: inserts; a rename; in-place updates in tables without `updated_at`; an unblock delete; a photo message delete; a **unique-key swap** (member codes of two members); and a **delete plus reuse** of the same unique code, phone and device key in a new row. `delta.sql` is now a **report only**, run on a disposable copy (for example `members inserts=2 updates=2 deletes=1`). It shows what a timestamp filter would miss.<br>The input (per-table COPY files, expected row count and md5, sequence values, objects) is sealed with SHA256SUMS. **Apply** runs as `rollback_runner`, a non-superuser that can only `SET ROLE service_role`; it is checked that it cannot use `session_replication_role`. It does `TRUNCATE` of all 12 tables plus COPY, parents first, in **one transaction**. Postgres enforces the FKs itself, and unique swaps and reuse cannot conflict. Every table's row count and md5 is **validated before COMMIT**.<br>The rest is outside the transaction, so a **journal** (`start → db-committed → sequences-done → objects-swapped → verified`) lets a re-run resume:<br>• sequences are advanced with `nextval`, because service_role has no UPDATE right on sequences (no `setval`), and a sequence that is ahead is refused;<br>• objects are staged, manifest-checked, then swapped in by rename;<br>• the end check needs the same fingerprint as "new", the same object manifest and no orphans.<br>**Tests:**<br>• (a) the backend is terminated mid-transaction: the target is unchanged, the journal shows no commit, and a re-run completes;<br>• (b) a wrong input that still matches SHA256SUMS is refused by pre-commit validation, and the target is unchanged;<br>• (c) the real rollback gives old == new. |
| 10b | **Orphan checker** (`orphans.sql`). Column pairs come from `unnest(conkey, confkey) WITH ORDINALITY`, with Postgres MATCH semantics: under SIMPLE, rows with any null are unchecked; under FULL, a partial null is a violation. Self-test on composite FKs declared in a **different column order** than the parent key: the clean fixtures, including partial nulls, give no false positive. Planted orphans are each found: a mispaired composite under SIMPLE, a partial null under FULL, non-matching under FULL, and a real-schema `jobs_employer_id_fkey` orphan. |
| 11 | **API authorization through PostgREST v12.2.3**, the REST engine Supabase serves at `/rest/v1`. It runs on the restored database with an authenticator role that may switch only to anon, authenticated and service_role, using HS256 JWTs signed with a throwaway secret. **Exactly 65 API checks:**<br>• anon reads `job_roles` (27 rows);<br>• anon and authenticated get 401/403 on GET, POST, PATCH and DELETE of every private table, on writes to `job_roles` and on `rpc/accept_urgent_shift`;<br>• a bad signature, an expired token and a superuser role claim are refused;<br>• service_role reads members (5 rows) and runs the RPC, which answers `shift_not_open` for the filled fixture shift.<br>Negative control: after widening one grant and policy, anon reads members through the API with 200. **Not covered:** Supabase's gateway apikey check, GoTrue sign-in and the Storage API (see §4). |
| 9 | After restore: the sequence continues, urgent codes stay unique, `accept_urgent_shift` works and a foreign key rejects an orphan. |

### Result on this branch (2026-12-15, Postgres 16.15, local)

- `RESULT: PASS`, exit 0, with every check above passing (steps 1–11).
- **Limit for real use:** on Lovable Cloud or Supabase the rollback runner needs a login that can `SET ROLE service_role` (or the equivalent grants) and a direct database connection. Whether Lovable gives that is unproven; see RECOVERY-PLAN gate 0.
- This is a local run. The CI job `rehearsal / backup-restore` runs the same script on Ubuntu 24.04 with Postgres 16 from the apt sources preinstalled on the runner image (the first CI run got 16.16 from PGDG; the major version is asserted and the exact version logged, so it is not pinned to a patch release) and age v1.2.1 and PostgREST v12.2.3 pinned by SHA-256, GitHub actions pinned to commit SHAs, bun pinned to 1.4.4. Uploading the artifact is required (`if-no-files-found: error`). It uploads logs as an artifact.

### Rehearsal findings that matter for a real move

1. **Roles are not in `pg_dump`.** The target must already have `anon`, `authenticated` and `service_role`. Any Supabase project has them; plain Postgres needs `roles.sql`.
2. **The key belongs to the owner.** In a real run, the owner runs `age-keygen` on their own device and shares only the public `age1…` line. The private key never goes into a repository, a chat or a cloud session. The script's throwaway key exists only for the rehearsal.
3. **Storage needs its own export.** `pg_dump` does not include file bytes. The `chat-media` objects need their own export, manifest and hash check, done the same way as steps 3–7.
4. **Fingerprint before and after.** The same `verify.sql` must run against the old and new database during the real move, with writes frozen. See RECOVERY-PLAN §3.

## 2. Portable build (no code change): `scripts/rehearsal/build-smoke.sh`

`@lovable.dev/vite-tanstack-config` builds for `cloudflare-module` by default. Outside Lovable's build sandbox it honours
`NITRO_PRESET`. Inside the sandbox the package deletes that variable, so Lovable publishing is unaffected.

The script:

1. **Builds** with `NITRO_PRESET=node-server` and only dummy values: the backend points at `127.0.0.1:9`, and the server secrets are sentinel strings. Vite gives these process values priority over the committed `.env`.
2. **Scans the output.** It fails on any of these:
   - a server sentinel baked into any file (secrets must be read at runtime);
   - `sb_secret_<value>` in the browser files (the bare prefix is a supabase-js literal);
   - any JWT in the browser files whose role is `service_role`;
   - the real Lovable Cloud project ref anywhere, which proves the backend comes only from env;
   - any Lovable URL other than `https://lovable.dev`. That one is the editor's postMessage origin allowlist, inert outside the Lovable editor.
3. **Negative controls**: it plants each of those five problems in a copy of the output, and the scan must refuse every one.
4. **Runs the server in a network namespace with only loopback** (`unshare --net`, with no route to the internet checked first). Results: `/` → 200 with title "Bharose Health Jobs", `/jobs` → 200, unknown path → 404, and no secret in any page. This shows the pages render with **no Lovable or other remote service reachable at runtime**.

Local result: `RESULT: PASS`. The CI job `rehearsal / portable-build-smoke` runs the same script and uploads the logs and the `.output` build as an artifact.

**Still not proven:** production host, cost, load, web push from a new origin, and data pages against a real (staging) backend.

## 3. What this does NOT do

- No production read or write, no restore of the paused Lovable Cloud database, no spend, no DNS change.
- It does not export real `chat-media` objects. That needs the owner and the live project.

## 4. Why some parts use stand-ins, and the next slice

This session cannot run Docker images: image downloads go to a CDN that its network does not allow. So a full local Supabase stack (`supabase start`) cannot run **here**.

GitHub Actions runners can run it. The next slice therefore adds a CI job that:

1. runs `supabase start` with a pinned CLI and loads the migrations plus the synthetic fixtures;
2. tests the real gateway (apikey), the real Storage API (private `chat-media`: list and read denied without a signed URL, signed URL expiry, cross-path refusal) and the PostgREST matrix again;
3. serves a **mock bot RPC** (`hj_claim_login` / `hj_claim_link` contract: single-use, expiry, device/role binding, no phone leak);
4. runs the node-server build against that local stack for an end-to-end sign-in → job → apply → chat (photo) → push-subscription test, with push sent to a local mock endpoint.
