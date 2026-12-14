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
| 1–2 | `drizzle/migrations/0000–0004` apply in order on plain Postgres 16, after creating NOLOGIN stand-ins for `anon`, `authenticated` and `service_role`. The migrations need no `auth` or `storage` schema. |
| 3 | Synthetic fixtures cover all 12 tables, all 3 sequences and the real `accept_urgent_shift` function. Two synthetic storage objects match the two `media_path` rows. |
| 4 | `pg_dump -Fc --serializable-deferrable` takes one consistent snapshot. Storage objects go into a deterministic tar plus a per-object SHA-256 manifest. |
| 5 | Every file is encrypted with `age` to a public key (`age1…`). `SHA256SUMS` covers the ciphertexts. |
| 6 | Negative checks. A flipped byte is refused by age and by SHA256SUMS. A wrong key is refused. |
| 7 | Restore uses only the encrypted files. It checks SHA256SUMS, decrypts, runs `pg_restore --single-transaction --exit-on-error`, then checks the hash of each object. |
| 8 | The source and restore fingerprints are byte-identical. The fingerprint covers row count and md5 of rows per table, sequence values, validation of every constraint, RLS, policies, grants, function ACLs, triggers and indexes. Every `media_path` has its object. |
| 8b | Negative control: a one-character change in a copied database is detected. |
| 9 | After restore, `member_public_seq` continues past the highest value, urgent codes stay unique, `accept_urgent_shift` works, and a foreign key rejects an orphan. |

### Result on this branch (2026-12-14, Postgres 16.15)

- 5 migrations applied. Rows restored: job_roles 27, members 5, jobs 2, applications 2, chat_messages 3, and 1 each in the other 7 tables. Two objects restored.
- 70 constraints, all validated. Fingerprints identical (186 lines).
- Tamper, wrong-key and changed-row checks all refused or detected as intended.
- `RESULT: PASS`, exit 0.

### Rehearsal findings that matter for a real move

1. **Roles are not in `pg_dump`.** The target must already have `anon`, `authenticated` and `service_role`. Any Supabase project has them; plain Postgres needs `roles.sql`.
2. **The key belongs to the owner.** In a real run, the owner runs `age-keygen` on their own device and shares only the public `age1…` line. The private key never goes into a repository, a chat or a cloud session. The script's throwaway key exists only for the rehearsal.
3. **Storage needs its own export.** `pg_dump` does not include file bytes. The `chat-media` objects need their own export, manifest and hash check, done the same way as steps 3–7.
4. **Fingerprint before and after.** The same `verify.sql` must run against the old and new database during the real move, with writes frozen. See RECOVERY-PLAN §3.

## 2. Portable build (no code change)

`@lovable.dev/vite-tanstack-config` builds for `cloudflare-module` by default. Outside Lovable's own build
sandbox it honours `NITRO_PRESET`. Inside the sandbox, the package ignores that variable, so
Lovable publishing is unaffected.

```
NITRO_PRESET=node-server npx vite build
PORT=3000 HOST=127.0.0.1 node .output/server/index.mjs
```

Checked locally on this branch:

- The build exits 0 and `.output/nitro.json` shows preset `node-server`.
- `/` → 200 (title "Bharose Health Jobs"), `/jobs` → 200, an unknown path → 404.
- `/.well-known/assetlinks.json` → 404 because PR #9 is not merged into this branch.
- The server ran with dummy backend values pointing at an unreachable local port, so no live data was read.

The backend is chosen only by environment variables: `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` (or the `VITE_` versions),
`SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PIN` and `VAPID_*`. Moving the backend needs no code change.

**Not proven yet:** that a host can run it in production, what that host costs, behaviour under load, and web push from the new origin. None of this is evidence that a move is ready.

## 3. What this does NOT do

- No production read or write, no restore of the paused Lovable Cloud database, no spend, no DNS change.
- It does not export real `chat-media` objects. That needs the owner and the live project.
