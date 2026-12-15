#!/usr/bin/env bash
# Health Jobs backup/restore REHEARSAL on a throwaway local Postgres.
# Synthetic data only. It never contacts any remote database, Lovable Cloud,
# Supabase or any other host. Everything lives in a temporary folder that is
# removed at the end unless KEEP=1.
#
# Usage:  bash scripts/rehearsal/rehearse.sh            (as a normal user)
#         sudo -u postgres bash scripts/rehearsal/rehearse.sh   (if you are root)
# Needs:  Postgres 16 server binaries (initdb, pg_ctl), psql, pg_dump,
#         pg_restore, age, age-keygen, sha256sum, tar.
# Prints: RESULT: PASS or RESULT: FAIL (exit status 0 or 1).
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
PGBIN="${PGBIN:-$(ls -d /usr/lib/postgresql/16/bin 2>/dev/null || dirname "$(command -v initdb)")}"
PORT="${PORT:-55432}"
WORK="$(mktemp -d "${TMPDIR:-/tmp}/hj-rehearsal.XXXXXX")"
LOG="$WORK/log"
fail() { echo "FAIL: $*"; echo "RESULT: FAIL"; exit 1; }
step() { echo; echo "== $*"; }

if [ "$(id -u)" = 0 ]; then fail "run as a normal user (Postgres refuses root): sudo -u postgres bash $0"; fi
for b in initdb pg_ctl psql pg_dump pg_restore; do [ -x "$PGBIN/$b" ] || fail "missing $PGBIN/$b"; done
for b in age age-keygen sha256sum tar; do command -v "$b" >/dev/null || fail "missing $b"; done

cleanup() {
  [ -n "${PGRST_PID:-}" ] && kill "$PGRST_PID" 2>/dev/null || true
  "$PGBIN/pg_ctl" -D "$WORK/pg" -m fast stop >/dev/null 2>&1 || true
  if [ "${KEEP:-0}" = 1 ]; then echo "kept: $WORK"; else rm -rf "$WORK"; fi
}
trap cleanup EXIT

psqlq() { "$PGBIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U rehearsal "$@"; }

# Expected object counts for migrations 0000-0004 (update together with a new migration).
EXPECT="tables=12 rls_on=12 constraints=70 policies=1 functions=2 triggers=5 sequences=3 indexes=55 job_roles=27"
counts() {
  psqlq -d "$1" -At -c "SELECT format('tables=%s rls_on=%s constraints=%s policies=%s functions=%s triggers=%s sequences=%s indexes=%s job_roles=%s',
    (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r'),
    (SELECT count(*) FROM pg_class WHERE relnamespace='public'::regnamespace AND relkind='r' AND relrowsecurity),
    (SELECT count(*) FROM pg_constraint WHERE connamespace='public'::regnamespace),
    (SELECT count(*) FROM pg_policies WHERE schemaname='public'),
    (SELECT count(*) FROM pg_proc WHERE pronamespace='public'::regnamespace),
    (SELECT count(*) FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid WHERE NOT t.tgisinternal AND c.relnamespace='public'::regnamespace),
    (SELECT count(*) FROM pg_sequences WHERE schemaname='public'),
    (SELECT count(*) FROM pg_indexes WHERE schemaname='public'),
    (SELECT count(*) FROM public.job_roles))"
}
expect_counts() { local got; got="$(counts "$1")"; [ "$got" = "$EXPECT" ] || fail "$1 counts: got '$got' expected '$EXPECT'"; echo "$1 counts as expected: $got"; }

# A storage path is safe only if every part starts with a letter or digit and
# uses letters, digits, dot, dash or underscore. That rules out "..", absolute
# paths, empty parts, backslashes and control characters.
SAFE_PATH='^[A-Za-z0-9][A-Za-z0-9._-]*(/[A-Za-z0-9][A-Za-z0-9._-]*)*$'
safe_path() { [[ "$1" =~ $SAFE_PATH ]]; }
# Archive must hold only plain files and folders with safe names.
check_tar() {
  local line name
  while IFS= read -r line; do
    case "${line:0:1}" in -|d) ;; *) echo "unsafe entry type: $line"; return 1;; esac
  done < <(tar -tvf "$1" 2>/dev/null)
  while IFS= read -r name; do
    name="${name#./}"; name="${name%/}"
    [ -z "$name" ] && continue
    safe_path "$name" || { echo "unsafe entry name: $name"; return 1; }
  done < <(tar -tf "$1" 2>/dev/null)
}
# Flip every bit of one byte at a fixed offset (always a real change).
flip_byte() {
  local f="$1" off="$2" b
  b=$(od -An -tu1 -j"$off" -N1 "$f" | tr -d ' ')
  printf "\\$(printf %03o $((b ^ 255)))" | dd of="$f" bs=1 seek="$off" conv=notrunc status=none
}

step "1. throwaway Postgres $("$PGBIN/postgres" --version | awk '{print $3}') in $WORK (socket only, no TCP)"
"$PGBIN/initdb" -D "$WORK/pg" -U rehearsal --auth=trust -E UTF8 --locale=C.UTF-8 >"$LOG" 2>&1 || { cat "$LOG"; fail initdb; }
"$PGBIN/pg_ctl" -D "$WORK/pg" -l "$WORK/pg.log" -w \
  -o "-k $WORK -p $PORT -c listen_addresses=''" start >/dev/null || { cat "$WORK/pg.log"; fail "pg start"; }
psqlq -d postgres -c "CREATE DATABASE source" -c "CREATE DATABASE restored"

step "2. Supabase role stand-ins + migrations 0000-0004 into 'source'"
psqlq -d postgres -f "$HERE/roles.sql"
n=0
for m in "$REPO"/drizzle/migrations/0*.sql; do
  psqlq -d source -f "$m" >/dev/null || fail "migration $(basename "$m")"
  echo "applied $(basename "$m")"; n=$((n+1))
done
[ "$n" -eq 5 ] || fail "expected exactly 5 migrations (0000-0004), found $n; update EXPECT"
expect_counts source

step "3. synthetic fixtures + synthetic storage objects"
psqlq -d source -f "$HERE/fixtures.sql" >/dev/null || fail fixtures
mkdir -p "$WORK/media-src"
psqlq -d source -At -c "SELECT media_path FROM public.chat_messages WHERE media_path IS NOT NULL ORDER BY 1" |
while read -r p; do
  safe_path "$p" || fail "unsafe media_path in database: $p"
  mkdir -p "$WORK/media-src/$(dirname "$p")"
  # Deterministic synthetic bytes (no real photo or voice note).
  printf 'synthetic object %s\n' "$p" | sha256sum | head -c 64 > "$WORK/media-src/$p"
done
(cd "$WORK/media-src" && find . -type f | sort | sed 's|^\./||' | xargs sha256sum) > "$WORK/objects.sha256"
echo "objects: $(wc -l < "$WORK/objects.sha256")"
for bad in "../etc/passwd" "/abs/x" "a/../b" "a//b" ".hidden" 'a\\b' "a/b/" ""; do
  safe_path "$bad" && fail "path check accepted '$bad'"
done
echo "path check refuses .., absolute, empty parts, hidden, backslash"

step "4. consistent snapshot (one serializable, deferrable transaction) + object archive"
"$PGBIN/pg_dump" -h "$WORK" -p "$PORT" -U rehearsal -d source -Fc --serializable-deferrable \
  --no-owner -f "$WORK/db.dump" || fail pg_dump
tar --sort=name --mtime='@0' --owner=0 --group=0 --numeric-owner -C "$WORK/media-src" -cf "$WORK/objects.tar" .
psqlq -d source -f "$HERE/verify.sql" > "$WORK/fingerprint.source" || fail "fingerprint source"

step "5. encrypt to an owner-held key (here: a throwaway key made for this run)"
# In a real run the owner makes the key on their own device with age-keygen
# and gives only the public "age1..." line. The private key never enters a
# repository, a chat or a cloud session.
age-keygen -o "$WORK/owner.key" 2>/dev/null
RECIP="$(age-keygen -y "$WORK/owner.key")"
for f in db.dump objects.tar objects.sha256 fingerprint.source; do
  age -r "$RECIP" -o "$WORK/$f.age" "$WORK/$f"
done
(cd "$WORK" && sha256sum db.dump.age objects.tar.age objects.sha256.age fingerprint.source.age > SHA256SUMS)
cat "$WORK/SHA256SUMS"

step "6. tamper checks (must be refused)"
size=$(stat -c %s "$WORK/db.dump.age")
for off in 0 40 200 $((size / 2)) $((size - 1)); do
  cp "$WORK/db.dump.age" "$WORK/bad.age"
  flip_byte "$WORK/bad.age" "$off"
  cmp -s "$WORK/db.dump.age" "$WORK/bad.age" && fail "flip at $off changed nothing"
  if age -d -i "$WORK/owner.key" -o /dev/null "$WORK/bad.age" 2>/dev/null; then fail "byte $off flipped and still decrypted"; fi
done
echo "flipped byte at 0, 40, 200, middle and last: all refused by age"
(cd "$WORK" && sed 's/db.dump.age/bad.age/' SHA256SUMS | grep bad.age | sha256sum -c --quiet 2>/dev/null) && fail "tampered file passed SHA256SUMS"
echo "tampered ciphertext refused by SHA256SUMS"
age-keygen -o "$WORK/wrong.key" 2>/dev/null
if age -d -i "$WORK/wrong.key" -o /dev/null "$WORK/db.dump.age" 2>/dev/null; then fail "wrong key decrypted"; fi
echo "wrong key refused"

step "7. restore into a fresh database from the encrypted files only"
mkdir "$WORK/r"
(cd "$WORK" && sha256sum -c --quiet SHA256SUMS) || fail "SHA256SUMS"
for f in db.dump objects.tar objects.sha256 fingerprint.source; do
  age -d -i "$WORK/owner.key" -o "$WORK/r/$f" "$WORK/$f.age" || fail "decrypt $f"
done
"$PGBIN/pg_restore" -h "$WORK" -p "$PORT" -U rehearsal -d restored --no-owner --exit-on-error \
  --single-transaction "$WORK/r/db.dump" || fail pg_restore
mkdir "$WORK/r/media"
check_tar "$WORK/r/objects.tar" || fail "unsafe archive"
tar -C "$WORK/r/media" --no-same-owner --no-same-permissions -xf "$WORK/r/objects.tar"
(cd "$WORK/r/media" && sha256sum -c --quiet "$WORK/r/objects.sha256") || fail "object hashes"
echo "objects restored and hash-checked: $(wc -l < "$WORK/r/objects.sha256")"
# negative control: archives with "..", an absolute name, or a symlink are refused before extraction
mkdir -p "$WORK/evil/sub" && echo x > "$WORK/evil/sub/f" && ln -s /etc/passwd "$WORK/evil/link"
tar -C "$WORK/evil" -cf "$WORK/evil-link.tar" link
tar -C "$WORK/evil" -cf "$WORK/evil-dotdot.tar" --transform 's|^sub/f$|../escape|' sub/f
tar -C "$WORK/evil" -cf "$WORK/evil-abs.tar" -P --transform 's|^sub/f$|/abs/escape|' sub/f
for t in evil-link evil-dotdot evil-abs; do
  check_tar "$WORK/$t.tar" >/dev/null && fail "unsafe archive $t accepted"
done
echo "unsafe archives (symlink, .., absolute) refused"

step "8. compare fingerprints (rows, sequences, constraints, RLS, policies, grants, functions, triggers, indexes)"
psqlq -d restored -f "$HERE/verify.sql" > "$WORK/fingerprint.restored" || fail "fingerprint restored"
if ! diff -u "$WORK/r/fingerprint.source" "$WORK/fingerprint.restored"; then fail "fingerprint differs"; fi
grep -q 'validated=f' "$WORK/fingerprint.restored" && fail "a constraint is not validated"
expect_counts restored
# every media_path in the database has an object in the archive
psqlq -d restored -At -c "SELECT media_path FROM public.chat_messages WHERE media_path IS NOT NULL ORDER BY 1" > "$WORK/paths"
while read -r p; do [ -f "$WORK/r/media/$p" ] || fail "missing object $p"; done < "$WORK/paths"
echo "fingerprints identical ($(wc -l < "$WORK/fingerprint.restored") lines); every media_path has its object"

step "8b. negative controls: each weakening must change the fingerprint"
MUTATIONS=(
  "row|UPDATE public.members SET name = name || 'x' WHERE member_code = 'TEST-S1'"
  "policy roles|ALTER POLICY \"Anyone can view job roles\" ON public.job_roles TO anon, authenticated, service_role"
  "policy using|ALTER POLICY \"Anyone can view job roles\" ON public.job_roles USING (sort_order > 0)"
  "rls off|ALTER TABLE public.members DISABLE ROW LEVEL SECURITY"
  "table grant|GRANT SELECT ON public.members TO anon"
  "PUBLIC grant|GRANT SELECT ON public.reports TO PUBLIC"
  "column grant|GRANT SELECT (phone) ON public.members TO authenticated"
  "schema grant|GRANT CREATE ON SCHEMA public TO anon"
  "function body|CREATE OR REPLACE FUNCTION public.set_updated_at() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS \$\$ BEGIN RETURN NEW; END; \$\$"
  "function security|ALTER FUNCTION public.accept_urgent_shift(uuid, uuid) SECURITY INVOKER"
  "function config|ALTER FUNCTION public.accept_urgent_shift(uuid, uuid) RESET search_path"
  "function acl|GRANT EXECUTE ON FUNCTION public.accept_urgent_shift(uuid, uuid) TO anon"
  "constraint weakened|ALTER TABLE public.shift_ratings DROP CONSTRAINT shift_ratings_rating_check, ADD CONSTRAINT shift_ratings_rating_check CHECK (rating BETWEEN 1 AND 50)"
  "constraint not valid|ALTER TABLE public.shift_ratings DROP CONSTRAINT shift_ratings_rating_check, ADD CONSTRAINT shift_ratings_rating_check CHECK (rating BETWEEN 1 AND 5) NOT VALID"
  "column default|ALTER TABLE public.members ALTER COLUMN is_available SET DEFAULT true"
  "trigger disabled|ALTER TABLE public.members DISABLE TRIGGER members_set_updated_at"
  "index changed|DROP INDEX public.reports_created_idx; CREATE INDEX reports_created_idx ON public.reports (created_at)"
  "sequence is_called|SELECT setval('public.member_public_seq', (SELECT last_value FROM public.member_public_seq), false)"
  "sequence value|SELECT setval('public.job_public_seq', 1)"
  "sequence cache|ALTER SEQUENCE public.urgent_public_seq CACHE 20"
  "sequence max|ALTER SEQUENCE public.urgent_public_seq MAXVALUE 9999"
  "sequence cycle|ALTER SEQUENCE public.urgent_public_seq CYCLE"
  "table owner|ALTER TABLE public.reports OWNER TO service_role"
  "function owner|ALTER FUNCTION public.accept_urgent_shift(uuid, uuid) OWNER TO service_role"
  "default ACL|ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO anon"
  "role membership|GRANT service_role TO anon @@UNDO@@ REVOKE service_role FROM anon"
  "role attribute|ALTER ROLE authenticated BYPASSRLS @@UNDO@@ ALTER ROLE authenticated NOBYPASSRLS"
)
i=0
for m in "${MUTATIONS[@]}"; do
  label="${m%%|*}"; rest="${m#*|}"; sql="${rest%% @@UNDO@@ *}"; undo=""; [ "$rest" != "$sql" ] && undo="${rest#* @@UNDO@@ }"
  i=$((i+1))
  psqlq -d postgres -c "CREATE DATABASE mut$i TEMPLATE restored" >/dev/null
  psqlq -d "mut$i" -c "$sql" >/dev/null || fail "mutation '$label' did not apply"
  psqlq -d "mut$i" -f "$HERE/verify.sql" > "$WORK/fp.mut$i" || fail "fingerprint mut$i"
  # Roles are cluster-wide: undo role changes at once so later steps see the original roles.
  if [ -n "$undo" ]; then psqlq -d "mut$i" -c "$undo" >/dev/null || fail "undo '$label'"; fi
  if diff -q "$WORK/r/fingerprint.source" "$WORK/fp.mut$i" >/dev/null; then fail "fingerprint missed: $label"; fi
  echo "detected: $label"
  [ "$label" = "table grant" ] && GRANT_DB="mut$i"
  [ "$label" = "function acl" ] && FUNC_DB="mut$i"
done

psqlq -d restored -f "$HERE/verify.sql" > "$WORK/fingerprint.after-mutations" || fail "fingerprint after mutations"
diff -q "$WORK/r/fingerprint.source" "$WORK/fingerprint.after-mutations" >/dev/null || fail "role mutations leaked into restored"
echo "$i weakenings detected; restored database unchanged afterwards"

step "8c. real permissions with SET ROLE (anon, authenticated, service_role)"
psqlq -d restored -f "$HERE/permissions.sql" > "$WORK/perm" 2>&1 || { cat "$WORK/perm"; fail "permission check"; }
grep -q 'RLS LEAK' "$WORK/perm" && fail "RLS leak"
oks=$(grep -c '^ok ' "$WORK/perm")
echo "$oks permission checks passed"
[ "$oks" -eq 139 ] || fail "expected exactly 139 permission checks, got $oks"
for db in "$GRANT_DB" "$FUNC_DB"; do
  if psqlq -d "$db" -f "$HERE/permissions.sql" > "$WORK/perm.$db" 2>&1; then fail "permission check missed a widened grant in $db"; fi
  grep -q 'PERMISSION MISMATCH: anon' "$WORK/perm.$db" || { cat "$WORK/perm.$db"; fail "permission check in $db failed for the wrong reason"; }
done
echo "widened table grant and widened function grant both caught by the permission check"

step "9. restored database keeps working (sequences continue, function runs, FKs enforced)"
psqlq -d restored -At <<'SQL' > "$WORK/post" || fail "post-restore checks"
\set ON_ERROR_STOP on
BEGIN;
INSERT INTO public.members (role, member_code, name, phone, device_key_hash, place)
VALUES ('seeker','TEST-S9','Post Restore','+910000000019','synthetic-dk-s9','Test Town');
SELECT CASE WHEN (SELECT public_seq FROM public.members WHERE member_code='TEST-S9') >
                 (SELECT max(public_seq) FROM public.members WHERE member_code<>'TEST-S9')
            THEN 'seq ok' ELSE 'seq BAD' END;
INSERT INTO public.urgent_shifts (employer_id, role_id, shift_date, start_time, end_time, pay_per_shift, needed_count, place)
VALUES ('00000000-0000-4000-8000-000000000002','scrub_nurse',DATE '2030-01-02',TIME '08:00',TIME '14:00',800,1,'Test Town');
SELECT CASE WHEN count(DISTINCT urgent_code) = count(*) THEN 'codes unique' ELSE 'codes BAD' END FROM public.urgent_shifts;
SELECT reason FROM public.accept_urgent_shift((SELECT id FROM public.urgent_shifts WHERE role_id='scrub_nurse'),'00000000-0000-4000-8000-000000000012');
SAVEPOINT fk;
DO $$ BEGIN
  INSERT INTO public.jobs (employer_id, role_id, salary_min, salary_max, shift, place)
  VALUES ('00000000-0000-4000-8000-0000000000ff','pharmacist',1,2,'day','x');
  RAISE EXCEPTION 'fk NOT enforced';
EXCEPTION WHEN foreign_key_violation THEN RAISE NOTICE 'fk enforced'; END $$;
ROLLBACK;
SQL
cat "$WORK/post"
grep -q '^seq ok$' "$WORK/post" || fail "member sequence did not continue"
grep -q '^codes unique$' "$WORK/post" || fail "urgent codes collide"
grep -q '^accepted$' "$WORK/post" || fail "accept_urgent_shift after restore"

step "10. rollback: one-transaction full replace as a non-superuser (service_role only), validated before COMMIT, with a recovery journal"
TABLES="job_roles members jobs applications push_subscriptions whatsapp_login_challenges urgent_shifts urgent_assignments shift_ratings chat_messages member_blocks reports"
psqlq -d postgres >/dev/null <<'SQL' || fail "runner role"
CREATE ROLE rollback_runner LOGIN NOINHERIT;   -- not a superuser; it can only SET ROLE service_role
GRANT service_role TO rollback_runner;
SQL
psqlr() { "$PGBIN/psql" -X -q -v ON_ERROR_STOP=1 -h "$WORK" -p "$PORT" -U rollback_runner "$@"; }
psqlq -d postgres -c "CREATE DATABASE cut_old TEMPLATE restored" -c "CREATE DATABASE cut_new TEMPLATE restored" >/dev/null
cp -r "$WORK/r/media" "$WORK/media-old"; cp -r "$WORK/r/media" "$WORK/media-new"
psqlq -d cut_old -f "$HERE/verify.sql" > "$WORK/fp.cut_old.before" || fail "fingerprint cut_old"
# Synthetic writes on the "new" backend after cutover, including a unique-key swap and reuse of a freed unique value.
psqlq -d cut_new >/dev/null <<'SQL' || fail "cutover writes"
INSERT INTO public.members (id, role, member_code, name, phone, device_key_hash, place, phone_verified_at)
VALUES ('00000000-0000-4000-8000-000000000014','seeker','TEST-S4','Test Seeker Four','+910000000014','synthetic-dk-s4','Test Town',now());
INSERT INTO public.applications (id, job_id, seeker_id) VALUES ('00000000-0000-4000-8000-000000000203','00000000-0000-4000-8000-000000000101','00000000-0000-4000-8000-000000000014');
INSERT INTO public.chat_messages (id, application_id, sender_id, recipient_id, kind, body, media_path)
VALUES ('00000000-0000-4000-8000-000000000404','00000000-0000-4000-8000-000000000203','00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000001','photo','','synthetic/a3/photo-2.bin');
INSERT INTO public.jobs (employer_id, role_id, salary_min, salary_max, shift, place)
VALUES ('00000000-0000-4000-8000-000000000002','lab_technician',10000,12000,'day','Test Town');
UPDATE public.members SET name = 'Test Seeker One (renamed)' WHERE member_code = 'TEST-S1';
UPDATE public.push_subscriptions SET enabled = false;                       -- no updated_at column
UPDATE public.whatsapp_login_challenges SET consumed_at = now();             -- no updated_at column
DELETE FROM public.member_blocks;                                            -- unblock = delete
DELETE FROM public.chat_messages WHERE id = '00000000-0000-4000-8000-000000000402';
-- unique-key swap between two members
UPDATE public.members SET member_code = 'TMP-SWAP' WHERE member_code = 'TEST-S1';
UPDATE public.members SET member_code = 'TEST-S1' WHERE member_code = 'TEST-S2';
UPDATE public.members SET member_code = 'TEST-S2' WHERE member_code = 'TMP-SWAP';
-- delete a member and reuse its unique values in a new row with a new id
DELETE FROM public.members WHERE member_code = 'TEST-S3';
INSERT INTO public.members (id, role, member_code, name, phone, device_key_hash, place)
VALUES ('00000000-0000-4000-8000-000000000015','seeker','TEST-S3','Test Seeker Three again','+910000000013','synthetic-dk-s3','Test Village');
SQL
mkdir -p "$WORK/media-new/synthetic/a3"
printf 'synthetic object synthetic/a3/photo-2.bin\n' | sha256sum | head -c 64 > "$WORK/media-new/synthetic/a3/photo-2.bin"
rm "$WORK/media-new/synthetic/a1/photo-1.bin"
psqlq -d cut_new -f "$HERE/verify.sql" > "$WORK/fp.cut_new" || fail "fingerprint cut_new"
manifest() { (cd "$1" && find . -type f | sort | sed 's|^\./||' | xargs -r sha256sum); }

# Change report on a disposable copy (shows what a timestamp filter would miss).
psqlq -d postgres -c "CREATE DATABASE cut_report TEMPLATE cut_old" >/dev/null
psqlq -d cut_report -c "CREATE SCHEMA incoming" >/dev/null
for t in $TABLES; do
  psqlq -d cut_report -c "CREATE TABLE incoming.$t (LIKE public.$t)" >/dev/null
  psqlq -d cut_new -c "\copy (SELECT * FROM public.$t) TO STDOUT" | psqlq -d cut_report -c "\copy incoming.$t FROM STDIN" || fail "copy $t"
done
psqlq -d cut_report -f "$HERE/delta.sql" > "$WORK/delta.out" || fail "delta report"
cat "$WORK/delta.out"
for need in "delta members inserts=2 updates=2 deletes=1" "delta push_subscriptions inserts=0 updates=1 deletes=0" \
            "delta whatsapp_login_challenges inserts=0 updates=1 deletes=0" "delta member_blocks inserts=0 updates=0 deletes=1" \
            "delta chat_messages inserts=1 updates=0 deletes=1"; do
  grep -qxF "$need" "$WORK/delta.out" || fail "expected '$need'"
done

# --- export the rollback input from "new" (files + expected counts/md5 + sequences + objects), then seal it
RB="$WORK/rb"; mkdir -p "$RB/objects"
rb_export() {
  for t in $TABLES; do psqlq -d cut_new -c "\copy (SELECT * FROM public.$t ORDER BY id) TO '$RB/$t.copy'" || fail "export $t"; done
  psqlq -d cut_new -At -F $'\t' -c "SELECT t,
      (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM public.%I', t), false, true, '')))[1]::text,
      (xpath('/row/m/text()', query_to_xml(format('SELECT md5(coalesce(string_agg(x::text, E''\n'' ORDER BY x.id), '''')) AS m FROM public.%I x', t), false, true, '')))[1]::text
    FROM unnest(string_to_array('$TABLES', ' ')) t" > "$RB/expected.tsv"
  psqlq -d cut_new -At -F $'\t' -c "SELECT sequencename,
      (xpath('/row/v/text()', query_to_xml(format('SELECT last_value AS v FROM public.%I', sequencename), false, true, '')))[1]::text,
      (xpath('/row/c/text()', query_to_xml(format('SELECT is_called AS c FROM public.%I', sequencename), false, true, '')))[1]::text
    FROM pg_sequences WHERE schemaname = 'public' ORDER BY 1" > "$RB/sequences.tsv"
  cp -r "$WORK/media-new/." "$RB/objects/"
  manifest "$RB/objects" > "$RB/objects.sha256"
  (cd "$RB" && find . -type f ! -name SHA256SUMS | sort | xargs sha256sum > SHA256SUMS)
}
rb_export

# --- apply: journal phases start -> db-committed -> sequences-done -> objects-swapped -> verified
rb_apply() {  # $1 target db, $2 target media dir, $3 optional "sleep seconds" injected after the reload (test only)
  local db="$1" media="$2" J="$WORK/journal.$1"
  touch "$J"; grep -qx start "$J" || echo start >> "$J"
  (cd "$RB" && sha256sum -c --quiet SHA256SUMS) || fail "rollback input does not match SHA256SUMS"
  if ! grep -qx db-committed "$J"; then
    {
      echo '\set ON_ERROR_STOP on'
      echo 'SET client_min_messages = warning;'
      echo 'BEGIN;'
      echo 'SET LOCAL ROLE service_role;'
      echo "SET LOCAL lock_timeout = '10s';"
      echo "TRUNCATE TABLE $(echo $TABLES | sed 's/[a-z_][a-z_]*/public.&/g; s/ /, /g');"
      for t in $TABLES; do echo "\\copy public.$t FROM '$RB/$t.copy'"; done
      [ -n "${3:-}" ] && echo "SELECT pg_sleep($3);"
      echo 'CREATE TEMP TABLE rb_expected (t text, n bigint, m text);'
      echo "\\copy rb_expected FROM '$RB/expected.tsv'"
      cat <<'VALIDATE'
DO $$
DECLARE r record; n bigint; m text; bad text := '';
BEGIN
  IF (SELECT count(*) FROM rb_expected) <> 12 THEN RAISE EXCEPTION 'expected file must list 12 tables'; END IF;
  FOR r IN SELECT * FROM rb_expected ORDER BY t LOOP
    EXECUTE format('SELECT count(*), md5(coalesce(string_agg(x::text, E''\n'' ORDER BY x.id), '''')) FROM public.%I x', r.t) INTO n, m;
    IF n <> r.n OR m <> r.m THEN bad := bad || format(' %s(rows %s/%s)', r.t, n, r.n); END IF;
  END LOOP;
  IF bad <> '' THEN RAISE EXCEPTION 'PRE-COMMIT VALIDATION FAILED:%', bad; END IF;
END $$;
VALIDATE
      echo 'COMMIT;'
    } > "$WORK/replace.$db.sql"
    psqlr -d "$db" -f "$WORK/replace.$db.sql" > "$WORK/replace.$db.out" 2>&1 || return 1
    echo db-committed >> "$J"
  fi
  if ! grep -qx sequences-done "$J"; then
    # service_role has USAGE/SELECT but not UPDATE on the sequences, so setval is not allowed: advance with nextval.
    while IFS=$'\t' read -r seq val called; do
      [ "$called" = true ] || [ "$called" = t ] || continue
      psqlr -d "$db" -At -c "SET ROLE service_role; DO \$\$ DECLARE cur bigint; BEGIN
          SELECT last_value INTO cur FROM public.$seq;
          IF cur > $val THEN RAISE EXCEPTION 'sequence $seq is ahead (% > $val); cannot move back', cur; END IF;
          WHILE (SELECT last_value FROM public.$seq) < $val OR NOT (SELECT is_called FROM public.$seq) LOOP PERFORM nextval('public.$seq'); END LOOP;
        END \$\$" >/dev/null < /dev/null || return 1
    done < "$RB/sequences.tsv"
    echo sequences-done >> "$J"
  fi
  if ! grep -qx objects-swapped "$J"; then
    rm -rf "$media.staging"; cp -r "$RB/objects" "$media.staging"
    [ "$(manifest "$media.staging")" = "$(cat "$RB/objects.sha256")" ] || return 1
    rm -rf "$media.prev"; [ -d "$media" ] && mv "$media" "$media.prev"
    mv "$media.staging" "$media"        # atomic rename
    echo objects-swapped >> "$J"
  fi
  psqlq -d "$db" -f "$HERE/verify.sql" > "$WORK/fp.$db.after" || return 1
  diff -q "$WORK/fp.cut_new" "$WORK/fp.$db.after" >/dev/null || return 1
  [ "$(manifest "$media")" = "$(cat "$RB/objects.sha256")" ] || return 1
  psqlq -d "$db" -f "$HERE/orphans.sql" >/dev/null || return 1
  echo verified >> "$J"
}
psqlr -d cut_old -At -c "SELECT rolsuper FROM pg_roles WHERE rolname = current_user" | grep -qx f || fail "runner must not be superuser"
if psqlr -d cut_old -c "SET session_replication_role = replica" >/dev/null 2>&1; then fail "runner could use replica mode"; fi
echo "runner is not a superuser and cannot use replica mode"

# (a) interrupted run: terminate the backend mid-transaction; the target must be unchanged; a re-run completes
psqlq -d postgres -c "CREATE DATABASE cut_int TEMPLATE cut_old" >/dev/null
cp -r "$WORK/media-old" "$WORK/media-int"
( rb_apply cut_int "$WORK/media-int" 60 ) > /dev/null 2>&1 &
BG=$!
for i in $(seq 1 60); do
  psqlq -d postgres -At -c "SELECT 1 FROM pg_stat_activity WHERE datname='cut_int' AND query LIKE 'SELECT pg_sleep%'" | grep -q 1 && break; sleep 0.5
done
psqlq -d postgres -At -c "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname='cut_int' AND query LIKE 'SELECT pg_sleep%'" | grep -qx t || fail "could not interrupt"
wait $BG 2>/dev/null || true
grep -qx db-committed "$WORK/journal.cut_int" && fail "interrupted run recorded a commit"
psqlq -d cut_int -f "$HERE/verify.sql" > "$WORK/fp.cut_int.mid" || fail "fingerprint cut_int"
diff -q "$WORK/fp.cut_old.before" "$WORK/fp.cut_int.mid" >/dev/null || fail "interrupted run changed the target"
echo "interrupted mid-transaction: target unchanged, journal = $(tr '\n' ' ' < "$WORK/journal.cut_int")"
rb_apply cut_int "$WORK/media-int" || { cat "$WORK"/replace.cut_int.out; cat "$WORK/journal.cut_int"; diff "$WORK/fp.cut_new" "$WORK/fp.cut_int.after" | head -20; fail "re-run after interruption"; }
echo "re-run after interruption completed: journal = $(tr '\n' ' ' < "$WORK/journal.cut_int")"

# (b) bad input that passes SHA256SUMS (as if exported wrongly) must be refused before COMMIT
psqlq -d postgres -c "CREATE DATABASE cut_bad TEMPLATE cut_old" >/dev/null
cp -r "$RB" "$WORK/rb.good"
sed -i '0,/Test Seeker Four/s//Test Seeker FOUR/' "$RB/members.copy"
(cd "$RB" && find . -type f ! -name SHA256SUMS | sort | xargs sha256sum > SHA256SUMS)
cp -r "$WORK/media-old" "$WORK/media-bad"
if rb_apply cut_bad "$WORK/media-bad" >/dev/null 2>&1; then fail "bad input was applied"; fi
grep -q 'PRE-COMMIT VALIDATION FAILED: members' "$WORK/replace.cut_bad.out" || { cat "$WORK/replace.cut_bad.out"; fail "refused for the wrong reason"; }
psqlq -d cut_bad -f "$HERE/verify.sql" > "$WORK/fp.cut_bad" || fail "fingerprint cut_bad"
diff -q "$WORK/fp.cut_old.before" "$WORK/fp.cut_bad" >/dev/null || fail "refused input still changed the target"
rm -rf "$RB"; mv "$WORK/rb.good" "$RB"
echo "wrong input refused by pre-commit validation; target unchanged"

# (c) the real rollback
rb_apply cut_old "$WORK/media-old" || { cat "$WORK"/replace.cut_old.out; fail "rollback"; }
echo "rollback done: old == new (fingerprint, objects), no orphans; journal = $(tr '\n' ' ' < "$WORK/journal.cut_old")"

step "10b. orphan checker self-test (composite keys, column order, MATCH SIMPLE / FULL, partial nulls)"
psqlq -d postgres -c "CREATE DATABASE orph" >/dev/null
psqlq -d orph -f "$HERE/orphans-selftest.sql" >/dev/null || fail "orphan fixtures"
psqlq -d orph -f "$HERE/orphans.sql" >/dev/null || fail "clean fixtures reported as orphans"
echo "clean composite fixtures (incl. partial nulls under MATCH SIMPLE): no false positive"
ORPH=(
  "c_simple_fk|INSERT INTO public.c_simple VALUES (10, 2, 1)"
  "c_full_fk|INSERT INTO public.c_full VALUES (10, NULL, 4)"
  "c_full_fk|INSERT INTO public.c_full VALUES (11, 9, 9)"
)
i=0
for o in "${ORPH[@]}"; do
  i=$((i+1)); want="${o%%|*}"; sql="${o#*|}"
  psqlq -d postgres -c "CREATE DATABASE orph$i TEMPLATE orph" >/dev/null
  psqlq -d "orph$i" -c "SET session_replication_role = replica; $sql" >/dev/null || fail "plant orphan $i"
  if psqlq -d "orph$i" -f "$HERE/orphans.sql" > "$WORK/orph$i.out" 2>&1; then fail "orphan $i not found: $sql"; fi
  grep -q "ORPHANS FOUND: 1; $want" "$WORK/orph$i.out" || { cat "$WORK/orph$i.out"; fail "orphan $i reported wrongly"; }
  echo "found: $want ($sql)"
done
psqlq -d postgres -c "CREATE DATABASE orphreal TEMPLATE restored" >/dev/null
psqlq -d orphreal -c "SET session_replication_role = replica; INSERT INTO public.jobs (employer_id, role_id, salary_min, salary_max, shift, place) VALUES ('00000000-0000-4000-8000-0000000000ff','pharmacist',1,2,'day','x')" >/dev/null
if psqlq -d orphreal -f "$HERE/orphans.sql" > "$WORK/orphreal.out" 2>&1; then fail "real-schema orphan not found"; fi
grep -q "jobs_employer_id_fkey" "$WORK/orphreal.out" || fail "real-schema orphan reported wrongly"
echo "found: jobs_employer_id_fkey on the real schema"
psqlq -d restored -f "$HERE/orphans.sql" >/dev/null || fail "restored has orphans"
echo "restored database: no orphans"

step "11. API authorization through PostgREST (the REST layer Supabase serves at /rest/v1), on the restored database"
# Stand-in for Supabase's API gateway: PostgREST with an authenticator role that may switch only
# to anon, authenticated and service_role, and HS256 JWTs signed with a throwaway secret.
# Not covered here: Supabase's gateway apikey check, GoTrue sign-in, Storage API.
PGRST="${POSTGREST_BIN:-$(command -v postgrest || true)}"
# Ready = our own PostgREST is alive and its schema cache answers (not 503).
wait_pgrst() {
  local i c
  for i in $(seq 1 60); do
    kill -0 "$PGRST_PID" 2>/dev/null || { cat "$WORK"/pgrst*.log; fail "PostgREST exited (port 55433 busy?)"; }
    c=$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:55433/job_roles?limit=1 || true)
    [ "$c" = 200 ] && return 0; sleep 0.5
  done
  fail "PostgREST not ready"
}
[ -x "$PGRST" ] || fail "PostgREST binary not found (set POSTGREST_BIN)"
echo "$("$PGRST" --version)"
JWT_SECRET="$(head -c 48 /dev/urandom | base64 -w0 | tr -d '/+=' | head -c 48)"
psqlq -d restored >/dev/null <<'SQL' || fail "authenticator role"
CREATE ROLE rehearsal_authenticator LOGIN NOINHERIT;
GRANT anon, authenticated, service_role TO rehearsal_authenticator;
SQL
cat > "$WORK/pgrst.conf" <<CONF
db-uri = "postgresql://rehearsal_authenticator@/restored?host=$WORK&port=$PORT"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "$JWT_SECRET"
server-host = "127.0.0.1"
server-port = 55433
CONF
"$PGRST" "$WORK/pgrst.conf" > "$WORK/pgrst.log" 2>&1 &
PGRST_PID=$!
wait_pgrst
b64url() { base64 -w0 | tr '+/' '-_' | tr -d '='; }
jwt() {  # $1 = payload JSON, $2 = secret
  local h p s; h=$(printf '{"alg":"HS256","typ":"JWT"}' | b64url); p=$(printf '%s' "$1" | b64url)
  s=$(printf '%s.%s' "$h" "$p" | openssl dgst -sha256 -hmac "$2" -binary | b64url); printf '%s.%s.%s' "$h" "$p" "$s"
}
EXP=$(( $(date +%s) + 600 ))
T_AUTH=$(jwt "{\"role\":\"authenticated\",\"exp\":$EXP}" "$JWT_SECRET")
T_SVC=$(jwt "{\"role\":\"service_role\",\"exp\":$EXP}" "$JWT_SECRET")
T_BADSIG=$(jwt "{\"role\":\"service_role\",\"exp\":$EXP}" "wrong-secret-wrong-secret-wrong-secret-0000")
T_EXPIRED=$(jwt "{\"role\":\"service_role\",\"exp\":$(( $(date +%s) - 60 ))}" "$JWT_SECRET")
T_SUPER=$(jwt "{\"role\":\"rehearsal\",\"exp\":$EXP}" "$JWT_SECRET")
api_n=0
api() {  # $1 label, $2 token or -, $3 method, $4 path, $5 expected codes (regex), [$6 body]
  local auth=() code; [ "$2" != - ] && auth=(-H "Authorization: Bearer $2")
  code=$(curl -s -o "$WORK/api.body" -w '%{http_code}' -X "$3" "${auth[@]}" -H 'Content-Type: application/json' \
         ${6:+--data "$6"} "http://127.0.0.1:55433$4")
  [[ "$code" =~ ^($5)$ ]] || { echo "API MISMATCH: $1 $3 $4 -> $code (expected $5): $(head -c 300 "$WORK/api.body")"; fail "api"; }
  api_n=$((api_n+1)); echo "ok api $1 $3 $4 -> $code"
}
api anon - GET "/job_roles?select=id" 200; [ "$(grep -o '"id"' "$WORK/api.body" | wc -l)" = 27 ] || fail "anon job_roles count"
for t in members jobs applications push_subscriptions whatsapp_login_challenges urgent_shifts urgent_assignments shift_ratings chat_messages member_blocks reports; do
  api anon - GET "/$t?select=*" '401|403'
  api authenticated "$T_AUTH" GET "/$t?select=*" '401|403'
  api anon - POST "/$t" '401|403' '{}'
  api authenticated "$T_AUTH" PATCH "/$t?id=eq.00000000-0000-4000-8000-000000000001" '401|403' '{}'
  api authenticated "$T_AUTH" DELETE "/$t?id=eq.00000000-0000-4000-8000-000000000001" '401|403'
done
api anon - POST "/job_roles" '401|403' '{"id":"x","code_prefix":"XX","name_en":"x","name_te":"x","icon":"x","sort_order":99}'
api authenticated "$T_AUTH" PATCH "/job_roles?id=eq.pharmacist" '401|403' '{"name_en":"hacked"}'
api anon - POST "/rpc/accept_urgent_shift" '401|403|404' '{"p_shift_id":"00000000-0000-4000-8000-000000000301","p_seeker_id":"00000000-0000-4000-8000-000000000012"}'
api authenticated "$T_AUTH" POST "/rpc/accept_urgent_shift" '401|403|404' '{"p_shift_id":"00000000-0000-4000-8000-000000000301","p_seeker_id":"00000000-0000-4000-8000-000000000012"}'
api bad-signature "$T_BADSIG" GET "/members?select=id" 401
api expired "$T_EXPIRED" GET "/members?select=id" 401
api superuser-claim "$T_SUPER" GET "/members?select=id" '401|403'
api service_role "$T_SVC" GET "/members?select=id" 200; [ "$(grep -o '"id"' "$WORK/api.body" | wc -l)" = 5 ] || fail "service_role members count"
# the fixture shift is already filled, so the function itself answers shift_not_open (proves it ran)
api service_role "$T_SVC" POST "/rpc/accept_urgent_shift" 200 '{"p_shift_id":"00000000-0000-4000-8000-000000000301","p_seeker_id":"00000000-0000-4000-8000-000000000011"}'
grep -q "shift_not_open" "$WORK/api.body" || { cat "$WORK/api.body"; fail "service_role rpc result"; }
kill $PGRST_PID; wait $PGRST_PID 2>/dev/null || true
[ "$api_n" -eq 65 ] || fail "expected exactly 65 API checks, got $api_n"
echo "$api_n API checks passed"
# negative control: widen a grant and the same API check must fail
psqlq -d restored -c "GRANT SELECT ON public.members TO anon; CREATE POLICY rehearsal_leak ON public.members FOR SELECT TO anon USING (true)" >/dev/null
"$PGRST" "$WORK/pgrst.conf" > "$WORK/pgrst2.log" 2>&1 &
PGRST_PID=$!
wait_pgrst
code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:55433/members?select=id")
kill $PGRST_PID; wait $PGRST_PID 2>/dev/null || true
psqlq -d restored -c "DROP POLICY rehearsal_leak ON public.members; REVOKE SELECT ON public.members FROM anon" >/dev/null
[ "$code" = 200 ] || fail "negative control: widened grant not visible through the API (got $code)"
echo "negative control: after widening, anon reads members through the API (200), so the API check is live"
psqlq -d restored -c "DROP OWNED BY rehearsal_authenticator; DROP ROLE rehearsal_authenticator" >/dev/null

echo
echo "RESULT: PASS"
