#!/usr/bin/env bash
# Portable build smoke test (no real backend, no secrets, no network).
# 1. Builds with NITRO_PRESET=node-server and DUMMY values only.
# 2. Scans the output: no sentinel secret, no real backend host, no
#    Lovable-hosted runtime URL in the browser files or the server files.
# 3. Runs the server in a network namespace with only loopback (no route to
#    the internet), so a page that renders proves it needs no Lovable or
#    other remote service at runtime.
# Needs: node + npm deps installed, unshare + ip (and root or passwordless sudo).
# Prints RESULT: PASS or RESULT: FAIL.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
fail() { echo "FAIL: $*"; echo "RESULT: FAIL"; exit 1; }

SENT=SMOKE_SENTINEL_7c1d
REAL_REF="$(sed -n 's/^VITE_SUPABASE_PROJECT_ID="\{0,1\}\([a-z0-9]*\)"\{0,1\}$/\1/p' .env 2>/dev/null || true)"
export NITRO_PRESET=node-server
export VITE_SUPABASE_URL=http://127.0.0.1:9 VITE_SUPABASE_PUBLISHABLE_KEY=sb_publishable_${SENT}_pub VITE_SUPABASE_PROJECT_ID=smokedummy
export SUPABASE_URL=http://127.0.0.1:9 SUPABASE_PUBLISHABLE_KEY=sb_publishable_${SENT}_pub
export SUPABASE_SERVICE_ROLE_KEY=${SENT}_service ADMIN_PIN=${SENT}_pin VAPID_PRIVATE_KEY=${SENT}_vapid LOVABLE_CRON_SECRET=${SENT}_cron

echo "== build"
rm -rf .output
npx vite build > /tmp/hj-smoke-build.log 2>&1 || { tail -40 /tmp/hj-smoke-build.log; fail "build"; }
grep -q '"preset": "node-server"' .output/nitro.json || fail "preset is not node-server"
echo "preset node-server"

scan_output() {  # $1 = output dir, $2 = file for the lovable URL list
  # Server-only secrets must not be baked into any output file (they are read at runtime).
  for s in "${SENT}_service" "${SENT}_pin" "${SENT}_vapid" "${SENT}_cron"; do
    if grep -rlF "$s" "$1"; then { echo "server secret $s baked into output"; return 1; }; fi
  done
  # Browser files: no service-role style key and no secret-key prefix.
  # (The supabase-js library contains the bare prefix "sb_secret_" as a literal; a real key has a body after it.)
  if grep -rlE 'sb_secret_[A-Za-z0-9_-]{8,}' "$1/public"; then { echo "secret key value in browser files"; return 1; }; fi
  # Any JWT in browser files must not carry role service_role.
  node -e '
    const fs=require("fs"),path=require("path");let bad=0,n=0;
    const walk=d=>fs.readdirSync(d,{withFileTypes:true}).forEach(e=>{const f=path.join(d,e.name);
      if(e.isDirectory())return walk(f);
      for(const m of fs.readFileSync(f,"latin1").matchAll(/eyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]+)\.[A-Za-z0-9_-]*/g)){n++;
        try{if(JSON.parse(Buffer.from(m[1],"base64url")).role==="service_role"){bad++;console.log("service_role JWT in",f)}}catch{}}});
    walk(process.argv[1]);console.log("JWTs in browser files:",n);process.exit(bad?1:0)' "$1/public" || { echo "service_role JWT in browser files"; return 1; }
  # The real backend must come only from env: its project ref must not be in the build.
  if [ -n "$REAL_REF" ] && grep -rlF "$REAL_REF" "$1"; then { echo "real backend ref $REAL_REF baked into build"; return 1; }; fi
  # Lovable: only the editor postMessage origin allowlist (https://lovable.dev, inert outside the editor) is tolerated.
  grep -rhoE 'https?://[a-z0-9.-]*lovable[a-z0-9.-]*' "$1" | sort -u > "$2" || true
  if grep -vxF 'https://lovable.dev' "$2"; then { echo "Lovable runtime URL in output"; return 1; }; fi
}
echo "== scan output"
scan_output "$(pwd)/.output" /tmp/hj-smoke-lovable.txt || fail "output scan"
echo "lovable references: $(tr '\n' ' ' < /tmp/hj-smoke-lovable.txt)(editor origin allowlist only)"
echo "no secrets, no real backend ref"
# Negative controls: plant each problem in a copy; the scan must refuse every one.
plant() { rm -rf /tmp/hj-smoke-copy; cp -r .output /tmp/hj-smoke-copy; printf '%s' "$2" >> "/tmp/hj-smoke-copy/$1"; }
jwt="eyJhbGciOiJIUzI1NiJ9.$(printf '{"role":"service_role"}' | base64 -w0 | tr '+/' '-_' | tr -d '=').c2ln"
asset="public/$(cd .output/public && find . -name '*.js' | head -1)"
for bad in "server/index.mjs|${SENT}_service" "$asset|sb_secret_ABCDEFGHIJKL" "$asset|$jwt" "$asset|${REAL_REF:-realref}" "$asset|https://x.lovable.app"; do
  plant "${bad%%|*}" "${bad#*|}"
  if scan_output /tmp/hj-smoke-copy /tmp/hj-smoke-copy.txt >/dev/null 2>&1; then fail "scan missed planted ${bad#*|}"; fi
done
rm -rf /tmp/hj-smoke-copy /tmp/hj-smoke-copy.txt
echo "planted server secret, secret key, service_role JWT, real backend ref and Lovable URL: all caught"

echo "== run with no network (loopback only)"
SUDO=""; [ "$(id -u)" = 0 ] || SUDO="sudo -E env PATH=$PATH"
$SUDO unshare --net bash -c '
  set -e
  ip link set lo up
  if ip route get 1.1.1.1 >/dev/null 2>&1; then echo "network still reachable"; exit 3; fi
  cd .output && PORT=3999 HOST=127.0.0.1 node server/index.mjs > /tmp/hj-smoke-srv.log 2>&1 &
  for i in $(seq 1 30); do curl -s -o /dev/null http://127.0.0.1:3999/ && break; sleep 1; done
  check() { code=$(curl -s -o /tmp/hj-smoke-page -w "%{http_code}" "http://127.0.0.1:3999$1"); echo "$1 -> $code"; [ "$code" = "$2" ] || exit 4
    if grep -qF "'"$SENT"'_" /tmp/hj-smoke-page && ! grep -qF "sb_publishable_'"$SENT"'_pub" /tmp/hj-smoke-page; then echo "secret in $1"; exit 5; fi
    if grep -qE "'"$SENT"'_(service|pin|vapid|cron)" /tmp/hj-smoke-page; then echo "server secret in $1"; exit 5; fi; }
  check / 200; grep -q "<title>Bharose Health Jobs" /tmp/hj-smoke-page || { echo "title missing"; exit 6; }
  check /jobs 200
  check /does-not-exist 404
  kill %1 2>/dev/null || true
' || fail "network-isolated run (exit $?)"
echo
echo "RESULT: PASS"
