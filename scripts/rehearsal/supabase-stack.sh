#!/usr/bin/env bash
# Local Supabase stack test (CI only; needs Docker). Synthetic data only, no real
# credentials, no real messages. Uses the keys that `supabase start` generates
# for the throwaway local stack.
#
# Covers: real API gateway (apikey), real PostgREST on Supabase roles and default
# privileges, real Storage API on a private chat-media bucket, GoTrue user JWT.
# Prints RESULT: PASS or RESULT: FAIL.
set -euo pipefail
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO="$(cd "$HERE/../.." && pwd)"
SB="${SUPABASE_BIN:-supabase}"
PROJ="${PROJ:-$(mktemp -d)}"
fail() { echo "FAIL: $*"; echo "RESULT: FAIL"; exit 1; }
step() { echo; echo "== $*"; }
n=0
check() {  # label, expected-regex, actual
  [[ "$3" =~ ^($2)$ ]] || fail "$1: got '$3', expected '$2'"
  n=$((n+1)); echo "ok $1 -> $3"
}

step "1. local stack: migrations 0000-0004 + synthetic fixtures"
mkdir -p "$PROJ" && cd "$PROJ"
"$SB" init >/dev/null 2>&1 || true
mkdir -p supabase/migrations
i=0
for m in "$REPO"/drizzle/migrations/0*.sql; do
  i=$((i+1)); cp "$m" "supabase/migrations/2026010100000${i}_$(basename "$m" .sql | cut -d_ -f2- ).sql"
done
ls supabase/migrations
"$SB" start -x realtime,studio,mailpit,imgproxy,edge-runtime,logflare,vector,supavisor,postgres-meta
eval "$("$SB" status -o env | sed "s/^/export SBV_/")"
"$SB" status -o env | sed "s/=.*/=…/"   # variable names only
API="$SBV_API_URL"; ANON="$SBV_ANON_KEY"; SVC="$SBV_SERVICE_ROLE_KEY"; DBURL="$SBV_DB_URL"
[ -n "$API" ] && [ -n "$ANON" ] && [ -n "$SVC" ] || fail "supabase status did not give keys"
psql "$DBURL" -v ON_ERROR_STOP=1 -q -f "$HERE/fixtures.sql" >/dev/null || fail fixtures
echo "stack up at $API"

step "2. database permissions with SET ROLE on real Supabase roles"
# Supabase grants table privileges to anon/authenticated by default; RLS (no policy) must still hide every row.
psql "$DBURL" -At -c "SELECT format('default grants on members: anon=%s authenticated=%s', has_table_privilege('anon','public.members','SELECT'), has_table_privilege('authenticated','public.members','SELECT'))"
for r in anon authenticated; do
  for t in members jobs applications push_subscriptions whatsapp_login_challenges urgent_shifts urgent_assignments shift_ratings chat_messages member_blocks reports; do
    got=$(psql "$DBURL" -qAt -c "SET ROLE $r; SELECT count(*) FROM public.$t" 2>/dev/null || echo denied)
    check "db $r reads $t" '0|denied' "$got"
  done
done

step "3. API gateway: requests without a valid apikey"
code() { curl -s -o /tmp/sb.body -w '%{http_code}' "$@"; }
# Observed on the local CLI stack: the gateway does not always reject a missing apikey (it treats it as anon).
# So this only RECORDS what the gateway does, and requires that such a request never gets more than anon.
echo "observed: no apikey -> job_roles $(code "$API/rest/v1/job_roles?select=id")"
echo "observed: garbage apikey -> job_roles $(code -H "apikey: not-a-key" "$API/rest/v1/job_roles?select=id")"
for hdr in "none" "garbage"; do
  args=(); [ "$hdr" = garbage ] && args=(-H "apikey: not-a-key" -H "Authorization: Bearer not-a-key")
  c=$(code "${args[@]}" "$API/rest/v1/members?select=*")
  if [ "$c" = 200 ]; then check "$hdr apikey members body" '\[\]' "$(cat /tmp/sb.body)"; else check "$hdr apikey members" '401|403' "$c"; fi
  check "$hdr apikey POST members" '401|403' "$(code -X POST "${args[@]}" -H 'Content-Type: application/json' --data '{}' "$API/rest/v1/members")"
done
check "anon job_roles" '200' "$(code -H "apikey: $ANON" "$API/rest/v1/job_roles?select=id")"
check "anon job_roles rows" '27' "$(grep -o '"id"' /tmp/sb.body | wc -l | tr -d ' ')"

step "4. PostgREST on Supabase: no private row reaches anon or a signed-in user"
curl -s -X POST "$API/auth/v1/admin/users" -H "apikey: $SVC" -H "Authorization: Bearer $SVC" -H 'Content-Type: application/json' \
  --data '{"email":"synthetic-user@example.invalid","password":"synthetic-password-123","email_confirm":true}' >/dev/null
USERJWT=$(curl -s -X POST "$API/auth/v1/token?grant_type=password" -H "apikey: $ANON" -H 'Content-Type: application/json' \
  --data '{"email":"synthetic-user@example.invalid","password":"synthetic-password-123"}' | sed -n 's/.*"access_token":"\([^"]*\)".*/\1/p')
[ -n "$USERJWT" ] || fail "GoTrue sign-in for the synthetic user"
for t in members jobs applications push_subscriptions whatsapp_login_challenges urgent_shifts urgent_assignments shift_ratings chat_messages member_blocks reports; do
  for who in anon user; do
    tok="$ANON"; [ "$who" = user ] && tok="$USERJWT"
    c=$(code -H "apikey: $ANON" -H "Authorization: Bearer $tok" "$API/rest/v1/$t?select=*")
    if [ "$c" = 200 ]; then check "$who GET $t body" '\[\]' "$(cat /tmp/sb.body)"; else check "$who GET $t" '401|403' "$c"; fi
    check "$who POST $t" '401|403' "$(code -X POST -H "apikey: $ANON" -H "Authorization: Bearer $tok" -H 'Content-Type: application/json' --data '{}' "$API/rest/v1/$t")"
    # PATCH/DELETE under RLS touch 0 rows; with Prefer: return=representation the body must be []
    c=$(code -X PATCH -H "apikey: $ANON" -H "Authorization: Bearer $tok" -H 'Content-Type: application/json' -H 'Prefer: return=representation' --data '{}' "$API/rest/v1/$t?id=not.is.null")
    if [ "$c" = 200 ]; then check "$who PATCH $t body" '\[\]' "$(cat /tmp/sb.body)"; else check "$who PATCH $t" '400|401|403' "$c"; fi
    c=$(code -X DELETE -H "apikey: $ANON" -H "Authorization: Bearer $tok" -H 'Prefer: return=representation' "$API/rest/v1/$t?id=not.is.null")
    if [ "$c" = 200 ]; then check "$who DELETE $t body" '\[\]' "$(cat /tmp/sb.body)"; else check "$who DELETE $t" '401|403' "$c"; fi
  done
done
check "anon rpc accept_urgent_shift" '401|403|404' "$(code -X POST -H "apikey: $ANON" -H 'Content-Type: application/json' --data '{"p_shift_id":"00000000-0000-4000-8000-000000000301","p_seeker_id":"00000000-0000-4000-8000-000000000012"}' "$API/rest/v1/rpc/accept_urgent_shift")"
check "service members" '200' "$(code -H "apikey: $SVC" -H "Authorization: Bearer $SVC" "$API/rest/v1/members?select=id")"
check "service members rows" '5' "$(grep -o '"id"' /tmp/sb.body | wc -l | tr -d ' ')"
psql "$DBURL" -At -c "SELECT count(*) FROM public.members" | grep -qx 5 || fail "anon/user writes changed members"

step "5. Storage API: private chat-media bucket"
check "create private bucket" '200' "$(code -X POST -H "apikey: $SVC" -H "Authorization: Bearer $SVC" -H 'Content-Type: application/json' --data '{"id":"chat-media","name":"chat-media","public":false}' "$API/storage/v1/bucket")"
printf 'synthetic object synthetic/a1/photo-1.bin\n' > /tmp/obj.bin
OBJ_SHA=$(sha256sum /tmp/obj.bin | cut -d' ' -f1)
check "upload (service)" '200' "$(code -X POST -H "apikey: $SVC" -H "Authorization: Bearer $SVC" -H 'Content-Type: application/octet-stream' --data-binary @/tmp/obj.bin "$API/storage/v1/object/chat-media/synthetic/a1/photo-1.bin")"
for who in anon user; do
  tok="$ANON"; [ "$who" = user ] && tok="$USERJWT"
  check "$who read object" '400|401|403|404' "$(code -H "apikey: $ANON" -H "Authorization: Bearer $tok" "$API/storage/v1/object/chat-media/synthetic/a1/photo-1.bin")"
  check "$who authenticated-path read" '400|401|403|404' "$(code -H "apikey: $ANON" -H "Authorization: Bearer $tok" "$API/storage/v1/object/authenticated/chat-media/synthetic/a1/photo-1.bin")"
  c=$(code -X POST -H "apikey: $ANON" -H "Authorization: Bearer $tok" -H 'Content-Type: application/json' --data '{"prefix":"synthetic/a1","limit":100}' "$API/storage/v1/object/list/chat-media")
  if [ "$c" = 200 ]; then check "$who list body" '\[\]' "$(cat /tmp/sb.body)"; else check "$who list" '400|401|403|404' "$c"; fi
  check "$who upload" '400|401|403' "$(code -X POST -H "apikey: $ANON" -H "Authorization: Bearer $tok" -H 'Content-Type: application/octet-stream' --data-binary @/tmp/obj.bin "$API/storage/v1/object/chat-media/synthetic/evil.bin")"
  check "$who sign" '400|401|403|404' "$(code -X POST -H "apikey: $ANON" -H "Authorization: Bearer $tok" -H 'Content-Type: application/json' --data '{"expiresIn":60}' "$API/storage/v1/object/sign/chat-media/synthetic/a1/photo-1.bin")"
done
check "public URL" '400|401|403|404' "$(code "$API/storage/v1/object/public/chat-media/synthetic/a1/photo-1.bin")"
sign() { curl -s -X POST -H "apikey: $SVC" -H "Authorization: Bearer $SVC" -H 'Content-Type: application/json' --data "{\"expiresIn\":$1}" \
  "$API/storage/v1/object/sign/chat-media/synthetic/a1/photo-1.bin" | sed -n 's/.*"signedURL":"\([^"]*\)".*/\1/p'; }
SURL=$(sign 60); [ -n "$SURL" ] || fail "sign (service)"
check "signed URL read" '200' "$(code "$API/storage/v1$SURL")"
check "signed URL bytes" "$OBJ_SHA" "$(sha256sum /tmp/sb.body | cut -d' ' -f1)"
check "signed URL other path" '400|401|403|404' "$(code "$API/storage/v1${SURL/photo-1.bin/photo-2.bin}")"
check "signed URL bad token" '400|401|403' "$(code "$API/storage/v1${SURL%?token=*}?token=${SURL##*token=}x")"
SHORT=$(sign 1); sleep 3
check "expired signed URL" '400|401|403' "$(code "$API/storage/v1$SHORT")"

echo
echo "$n checks passed"
echo "RESULT: PASS"
