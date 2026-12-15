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
)
i=0
for m in "${MUTATIONS[@]}"; do
  label="${m%%|*}"; sql="${m#*|}"; i=$((i+1))
  psqlq -d postgres -c "CREATE DATABASE mut$i TEMPLATE restored" >/dev/null
  psqlq -d "mut$i" -c "$sql" >/dev/null || fail "mutation '$label' did not apply"
  psqlq -d "mut$i" -f "$HERE/verify.sql" > "$WORK/fp.mut$i" || fail "fingerprint mut$i"
  if diff -q "$WORK/r/fingerprint.source" "$WORK/fp.mut$i" >/dev/null; then fail "fingerprint missed: $label"; fi
  echo "detected: $label"
  [ "$label" = "table grant" ] && GRANT_DB="mut$i"
  [ "$label" = "function acl" ] && FUNC_DB="mut$i"
done

step "8c. real permissions with SET ROLE (anon, authenticated, service_role)"
psqlq -d restored -f "$HERE/permissions.sql" > "$WORK/perm" 2>&1 || { cat "$WORK/perm"; fail "permission check"; }
grep -q 'RLS LEAK' "$WORK/perm" && fail "RLS leak"
oks=$(grep -c '^ok ' "$WORK/perm")
echo "$oks permission checks passed"
[ "$oks" -eq 51 ] || fail "expected exactly 51 permission checks, got $oks"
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

echo
echo "RESULT: PASS"
