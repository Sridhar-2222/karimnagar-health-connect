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
[ "$n" -ge 5 ] || fail "expected at least 5 migrations, found $n"

step "3. synthetic fixtures + synthetic storage objects"
psqlq -d source -f "$HERE/fixtures.sql" >/dev/null || fail fixtures
mkdir -p "$WORK/media-src"
psqlq -d source -At -c "SELECT media_path FROM public.chat_messages WHERE media_path IS NOT NULL ORDER BY 1" |
while read -r p; do
  mkdir -p "$WORK/media-src/$(dirname "$p")"
  # Deterministic synthetic bytes (no real photo or voice note).
  printf 'synthetic object %s\n' "$p" | sha256sum | head -c 64 > "$WORK/media-src/$p"
done
(cd "$WORK/media-src" && find . -type f | sort | sed 's|^\./||' | xargs sha256sum) > "$WORK/objects.sha256"
echo "objects: $(wc -l < "$WORK/objects.sha256")"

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
cp "$WORK/db.dump.age" "$WORK/bad.age"
printf '\x00' | dd of="$WORK/bad.age" bs=1 seek=200 conv=notrunc status=none
if age -d -i "$WORK/owner.key" -o /dev/null "$WORK/bad.age" 2>/dev/null; then fail "tampered ciphertext decrypted"; fi
echo "tampered ciphertext refused by age"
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
tar -C "$WORK/r/media" -xf "$WORK/r/objects.tar"
(cd "$WORK/r/media" && sha256sum -c --quiet "$WORK/r/objects.sha256") || fail "object hashes"
echo "objects restored and hash-checked: $(wc -l < "$WORK/r/objects.sha256")"

step "8. compare fingerprints (rows, sequences, constraints, RLS, policies, grants, functions, triggers, indexes)"
psqlq -d restored -f "$HERE/verify.sql" > "$WORK/fingerprint.restored" || fail "fingerprint restored"
if ! diff -u "$WORK/r/fingerprint.source" "$WORK/fingerprint.restored"; then fail "fingerprint differs"; fi
grep -q 'validated=f' "$WORK/fingerprint.restored" && fail "a constraint is not validated"
# every media_path in the database has an object in the archive
psqlq -d restored -At -c "SELECT media_path FROM public.chat_messages WHERE media_path IS NOT NULL ORDER BY 1" > "$WORK/paths"
while read -r p; do [ -f "$WORK/r/media/$p" ] || fail "missing object $p"; done < "$WORK/paths"
echo "fingerprints identical ($(wc -l < "$WORK/fingerprint.restored") lines); every media_path has its object"

step "8b. the fingerprint notices a one-character change (negative control)"
psqlq -d postgres -c "CREATE DATABASE mutated TEMPLATE restored"
psqlq -d mutated -c "UPDATE public.members SET name = name || 'x' WHERE member_code = 'TEST-S1'" >/dev/null
psqlq -d mutated -f "$HERE/verify.sql" > "$WORK/fingerprint.mutated" || fail "fingerprint mutated"
if diff -q "$WORK/r/fingerprint.source" "$WORK/fingerprint.mutated" >/dev/null; then fail "fingerprint missed a changed row"; fi
echo "changed row detected"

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
