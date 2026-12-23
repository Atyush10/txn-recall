#!/usr/bin/env bash
# End-to-end API smoke test against a running server (default http://localhost:3012).
set -u
B=${BASE_URL:-http://localhost:3012}
T=$(mktemp -d); A="$T/a"; Bj="$T/b"
pass=0; fail=0

OUTBOX=${EMAIL_OUTBOX_FILE:-/tmp/recall-outbox.jsonl}
reset_limits() { $TESTDB reset-limits; }
# Latest verification token emailed to $1 (waits up to 10 s for the async mailer)
token_for() {
  for _ in $(seq 1 20); do
    t=$(node -e 'const fs=require("fs");const [f,to]=process.argv.slice(1);if(!fs.existsSync(f))process.exit(0);const m=fs.readFileSync(f,"utf8").trim().split("\n").map(l=>JSON.parse(l)).filter(e=>e.to===to&&/verify\?token=/.test(e.text)).pop();if(m)console.log(decodeURIComponent(m.text.match(/token=([^\s]+)/)[1]))' "$OUTBOX" "$1")
    [ -n "$t" ] && { echo "$t"; return; }; sleep 0.5
  done
}
# MODE=prod: server is a production build (no email outbox) → create verified users via script
MODE=${SMOKE_MODE:-dev}
make_user() { # email jar
  if [ "$MODE" = prod ]; then
    npx tsx --env-file=.env scripts/create-test-user.ts "$1" "$PW" >/dev/null 2>&1
    req -c "$2" -H 'Content-Type: application/json' -d "$(printf '{"email":"%s","password":"%s"}' "$1" "$PW")" $B/api/auth/login
  else
    req -H 'Content-Type: application/json' -d "$(body "$1" "$PW" true)" $B/api/auth/signup >/dev/null
    verify "$(token_for "$1")" "$PW" "$2"
  fi
}
skip_unless_dev() { [ "$MODE" = dev ] || { echo "SKIP  $1 (dev-mode only: needs email outbox)"; return 1; }; }
verify() { req -c "$3" -H 'Content-Type: application/json' -d "$(printf '{"token":"%s","password":"%s"}' "$1" "$2")" $B/api/auth/verify; }
TESTDB="npx tsx --env-file=.env scripts/test-db.ts"
$TESTDB reset-limits  # local/CI only: start with fresh rate-limit windows
check() { if [ "$2" = "$3" ]; then echo "PASS  $1"; pass=$((pass+1)); else echo "FAIL  $1 (expected $3, got $2)"; fail=$((fail+1)); fi; }
req() { curl -s -o "$T/out.json" -w '%{http_code}' -H "Origin: $B" "$@"; }
EA="smoke-a-$RANDOM@example.com"; EB="smoke-b-$RANDOM@example.com"; PW="correct horse battery 42"

body() { printf '{"email":"%s","password":"%s","acceptPrivacy":%s,"confirmAdult":true}' "$1" "$2" "$3"; }
J_WEAK=$(body "$EA" "password123" true); J_NOCONSENT=$(body "$EA" "$PW" false); J_A=$(body "$EA" "$PW" true); J_B=$(body "$EB" "$PW" true)
J_LOGIN_BAD=$(printf '{"email":"%s","password":"wrong-password-1"}' "$EA"); J_LOGIN_OK=$(printf '{"email":"%s","password":"%s"}' "$EA" "$PW")
J_DEL=$(printf '{"password":"%s","confirm":"DELETE"}' "$PW")

check "landing page"                    "$(curl -s -o /dev/null -w '%{http_code}' $B/)" 200
check "security headers present"        "$(curl -sI $B/ | grep -ci 'content-security-policy\|x-frame-options')" 2
check "signup rejects weak password"    "$(req -c $A -H 'Content-Type: application/json' -d "$J_WEAK" $B/api/auth/signup)" 400
check "signup requires consent"         "$(req -c $A -H 'Content-Type: application/json' -d "$J_NOCONSENT" $B/api/auth/signup)" 400
check "cross-site signup blocked (CSRF)" "$(curl -s -o /dev/null -w '%{http_code}' -H 'Origin: https://evil.example' -H 'Content-Type: application/json' -d "$J_A" $B/api/auth/signup)" 403
check "signup user A -> 202 check inbox" "$(req -H 'Content-Type: application/json' -d "$J_A" $B/api/auth/signup)" 202
FIRST=$(cat $T/out.json)
check "unverified account can't sign in" "$(req -H 'Content-Type: application/json' -d "$J_LOGIN_OK" $B/api/auth/login)" 401
if skip_unless_dev "verification-link checks"; then
TOK_A=$(token_for "$EA")
check "verification email sent"         "$([ -n "$TOK_A" ] && echo yes)" yes
check "verify with wrong password"      "$(verify "$TOK_A" "not the password 1" $A)" 400
check "verify with right password"      "$(verify "$TOK_A" "$PW" $A)" 200
check "verification link is single-use" "$(verify "$TOK_A" "$PW" $T/x)" 400
else
check "login (verified test user)"      "$(make_user "$EA" $A)" 200
fi
check "session cookie is HttpOnly"      "$(grep -c '#HttpOnly_' $A)" 1
[ "$MODE" = prod ] && check "prod cookie is __Host- + Secure" "$(grep -c 'TRUE.*__Host-recall_session' $A)" 1
check "existing-email signup: identical response (no enumeration)" "$(req -H 'Content-Type: application/json' -d "$J_A" $B/api/auth/signup; [ "$(cat $T/out.json)" = "$FIRST" ] && echo same)" "202same"
check "unauthenticated API -> 401"      "$(curl -s -o /dev/null -w '%{http_code}' $B/api/transactions)" 401
check "me"                              "$(req -b $A $B/api/me)" 200
check "upload HDFC statement"           "$(req -b $A -F file=@samples/hdfc-nov-2026.csv $B/api/statements)" 201
check "  84 rows added"                 "$(node -pe 'require(process.argv[1]).added' $T/out.json)" 84
check "re-upload adds 0 (dedupe)"       "$(req -b $A -F file=@samples/hdfc-nov-2026.csv $B/api/statements; node -pe 'require(process.argv[1]).added' $T/out.json)" "2000"
check "upload SBI statement"            "$(req -b $A -F file=@samples/sbi-oct-2026.csv $B/api/statements)" 201
check "reject non-CSV"                  "$(printf '%%PDF-1.4\0\0' > $T/x.pdf; req -b $A -F file=@$T/x.pdf $B/api/statements)" 415
check "reject unrecognised CSV"         "$(printf 'a,b\n1,2\n' > $T/x.csv; req -b $A -F file=@$T/x.csv $B/api/statements)" 422
req -b $A $B/api/transactions >/dev/null
check "168 transactions loaded"         "$(node -pe 'require(process.argv[1]).txns.length' $T/out.json)" 168
TEA=$(node -pe 'require(process.argv[1]).txns.find(t=>t.decoded.vpa==="q912345678@ybl").id' $T/out.json)
STMT=$(req -b $A $B/api/statements >/dev/null; node -pe 'require(process.argv[1]).statements[0].id' $T/out.json)
check "learn-once rule for tea stall"   "$(req -b $A -X PATCH -H 'Content-Type: application/json' -d '{"description":"Tea stall near office","category":"Food & Dining","applyToPayee":true}' $B/api/transactions/$TEA)" 200
req -b $A $B/api/transactions >/dev/null
check "  rule applied to all 32 visits" "$(node -pe 'require(process.argv[1]).txns.filter(t=>t.description==="Tea stall near office").length' $T/out.json)" 32
check "quick capture note"              "$(req -b $A -H 'Content-Type: application/json' -d '{"date":"2026-11-18","amount":560,"note":"Movie with college friends"}' $B/api/notes)" 201
req -b $A $B/api/transactions >/dev/null
check "  note matched to statement line" "$(node -pe 'require(process.argv[1]).txns.filter(t=>t.source==="note").length>=1' $T/out.json)" true
check "invalid note rejected"           "$(req -b $A -H 'Content-Type: application/json' -d '{"date":"nope","amount":-5,"note":""}' $B/api/notes)" 400
check "impossible date rejected (30 Feb)"  "$(req -b $A -H 'Content-Type: application/json' -d '{"date":"2026-02-30","amount":20,"note":"x"}' $B/api/notes)" 400
check "set budget"                      "$(req -b $A -X PUT -H 'Content-Type: application/json' -d '{"category":"Food & Dining","amount":6000}' $B/api/budgets)" 200
check "export CSV (UTF-8 BOM for Excel)" "$(curl -s -b $A $B/api/export | head -1 | sed $'s/^\xEF\xBB\xBF//' | cut -c1-16)" "Date,Description"
check "AI blocked without opt-in/key"   "$(req -b $A -X POST $B/api/ai/enrich)" 400
check "user B signed in"                 "$(make_user "$EB" $Bj)" 200
req -b $Bj $B/api/transactions >/dev/null
check "B sees none of A's transactions" "$(node -pe 'require(process.argv[1]).txns.length' $T/out.json)" 0
check "B can't edit A's transaction"    "$(req -b $Bj -X PATCH -H 'Content-Type: application/json' -d '{"description":"x","category":"Cash"}' $B/api/transactions/$TEA)" 404
check "B can't delete A's statement"    "$(req -b $Bj -X DELETE $B/api/statements/$STMT)" 404
check "B bulk edit of A's ids = 0"      "$(req -b $Bj -H 'Content-Type: application/json' -d "$(printf '{"ids":["%s"],"description":"x","category":"Cash"}' "$TEA")" $B/api/transactions/bulk; node -pe 'require(process.argv[1]).updated' $T/out.json)" "2000"
check "no plaintext narrations in DB"    "$($TESTDB plaintext-count)" 0
check "wrong password -> 401"           "$(req -H 'Content-Type: application/json' -d "$J_LOGIN_BAD" $B/api/auth/login)" 401
for i in 1 2 3 4; do req -H 'Content-Type: application/json' -d "$J_LOGIN_BAD" $B/api/auth/login >/dev/null; done
check "login rate limited after 5"      "$(req -H 'Content-Type: application/json' -d "$J_LOGIN_OK" $B/api/auth/login)" 429
check "forgot password (no enumeration)" "$(req -H 'Content-Type: application/json' -d '{"email":"nobody@example.com"}' $B/api/auth/forgot)" 200
# Right to erasure (DPDP): deleting an account must leave ZERO rows for that user in every table
check "app connection enforces foreign keys" "$($TESTDB fk-enforced)" 1
UID_A=$($TESTDB user-id "$EA")
check "user A has data before deletion"  "$([ "$($TESTDB rows-for-user "$UID_A")" -gt 100 ] && echo yes)" yes
check "logout"                          "$(req -b $A -c $A -X POST $B/api/auth/logout)" 200
check "old cookie no longer works"      "$(req -b $A $B/api/me)" 401
reset_limits; req -c $A -H "Content-Type: application/json" -d "$J_LOGIN_OK" $B/api/auth/login >/dev/null
check "delete account A (with data)"    "$(req -b $A -X DELETE -H 'Content-Type: application/json' -d "$J_DEL" $B/api/account)" 200
check "erasure: 0 rows left for user A in every table" "$($TESTDB rows-for-user "$UID_A")" 0
check "delete account B"                "$(req -b $Bj -X DELETE -H 'Content-Type: application/json' -d "$J_DEL" $B/api/account)" 200
# Account pre-hijacking: attacker signs up with the victim's email first, using the attacker's password
if skip_unless_dev "pre-hijacking checks"; then
reset_limits; EV="victim-$RANDOM@example.com"; PWX="attacker pass 99 xyz"; PWV="victim pass 77 abc"
req -H 'Content-Type: application/json' -d "$(body "$EV" "$PWX" true)" $B/api/auth/signup >/dev/null; TOK_X=$(token_for "$EV")
req -H 'Content-Type: application/json' -d "$(body "$EV" "$PWV" true)" $B/api/auth/signup >/dev/null; sleep 1
TOK_V=$(node -e 'const fs=require("fs");const [f,to,x]=process.argv.slice(1);const m=fs.readFileSync(f,"utf8").trim().split("\n").map(l=>JSON.parse(l)).filter(e=>e.to===to&&/token=/.test(e.text)).map(e=>decodeURIComponent(e.text.match(/token=([^\s]+)/)[1])).filter(t=>t!==x).pop();console.log(m||"")' "$OUTBOX" "$EV" "$TOK_X")
check "pre-hijack: victim can't finish with attacker's link" "$(verify "$TOK_X" "$PWV" $T/v)" 400
check "pre-hijack: victim finishes with own link" "$(verify "$TOK_V" "$PWV" $T/v)" 200
check "pre-hijack: attacker's password doesn't work" "$(req -H 'Content-Type: application/json' -d "$(printf '{"email":"%s","password":"%s"}' "$EV" "$PWX")" $B/api/auth/login)" 401
fi
# M1: a third party floods sign-ups for the victim's address; the victim must still get a working link
if skip_unless_dev "signup-flood check"; then
reset_limits; EB2="blocked-$RANDOM@example.com"
for i in 1 2 3 4; do req -H 'Content-Type: application/json' -d "$(body "$EB2" "attacker pw $i xyz12" true)" $B/api/auth/signup >/dev/null; done
reset_limits; req -H 'Content-Type: application/json' -d "$(body "$EB2" "$PW" true)" $B/api/auth/signup >/dev/null; sleep 2
check "signup flood can't block the real owner" "$(verify "$(token_for "$EB2")" "$PW" $T/b2)" 200
fi
check "resend gives a generic response"  "$(req -H 'Content-Type: application/json' -d '{"email":"nobody-x@example.com"}' $B/api/auth/resend)" 200
reset_limits; for i in 1 2 3 4 5; do req -H 'Content-Type: application/json' -d "$J_WEAK" $B/api/auth/signup >/dev/null; done
check "spoofed X-Forwarded-For can't bypass signup limit" "$(req -H 'X-Forwarded-For: 203.0.113.99' -H 'Content-Type: application/json' -d "$(body "spoof-$RANDOM@example.com" "$PW" true)" $B/api/auth/signup)" 429
# Try with a sample statement: an isolated throwaway account, run through the real upload path, never AI
reset_limits; D="$T/d"; D2="$T/d2"
check "cross-site demo blocked (CSRF)"   "$(curl -s -o /dev/null -w '%{http_code}' -X POST -H 'Origin: https://evil.example' $B/api/demo)" 403
check "start sample demo"               "$(req -c $D -X POST $B/api/demo)" 201
check "demo holds the 150 sample lines" "$(req -b $D $B/api/transactions; node -pe 'require(process.argv[1]).txns.length' $T/out.json)" "200150"
check "demo is labelled sample data"    "$(req -b $D $B/api/me; node -pe 'require(process.argv[1]).isDemo' $T/out.json)" "200true"
DEMO_EMAIL=$(node -pe 'require(process.argv[1]).email' $T/out.json); UID_D=$($TESTDB user-id "$DEMO_EMAIL")
check "demo sessions are isolated"      "$(req -c $D2 -X POST $B/api/demo >/dev/null; req -b $D2 $B/api/transactions; node -pe 'require(process.argv[1]).txns.length' $T/out.json)" "200150"
check "demo can't turn on AI"           "$(req -b $D -X PATCH -H 'Content-Type: application/json' -d '{"aiEnabled":true}' $B/api/me)" 403
check "demo can't run the AI fallback"  "$(req -b $D -X POST $B/api/ai/enrich)" 403
check "demo account has no usable password" "$(req -H 'Content-Type: application/json' -d "$(printf '{"email":"%s","password":"%s"}' "$DEMO_EMAIL" 'a-guess-at-the-demo-password')" $B/api/auth/login)" 401
check "metrics: upload counted, inbox not yet opened" "$($TESTDB metric-for-user "$UID_D" | cut -d' ' -f1,3,4)" "demo - -"
check "metrics need a session"          "$(req -X POST -H 'Content-Type: application/json' -d '{"event":"open"}' $B/api/metrics/inbox)" 401
check "metrics: inbox open recorded"    "$(req -b $D -X POST -H 'Content-Type: application/json' -d '{"event":"open"}' $B/api/metrics/inbox)$($TESTDB metric-for-user "$UID_D" | cut -d' ' -f3,4)" "200opened -"
req -b $D $B/api/transactions >/dev/null
IDS=$(node -pe 'JSON.stringify(require(process.argv[1]).txns.filter(t=>t.confidence!=="high").map(t=>t.id))' $T/out.json)
req -b $D -X POST -H 'Content-Type: application/json' -d "{\"ids\":$IDS,\"description\":\"Smoke label\",\"category\":\"Shopping\"}" $B/api/transactions/bulk >/dev/null
check "metrics: inbox cleared after tagging everything" "$(req -b $D -X POST -H 'Content-Type: application/json' -d '{"event":"change"}' $B/api/metrics/inbox)$($TESTDB metric-for-user "$UID_D" | cut -d' ' -f3,4)" "200opened cleared"
check "metrics: counts move from review to tagged" "$($TESTDB metric-for-user "$UID_D" | cut -d' ' -f2 | cut -d/ -f1,4)" "150/0"
for i in 1 2 3; do req -X POST $B/api/demo >/dev/null; done
check "demo creation is rate-limited"   "$(req -X POST $B/api/demo)" 429
$TESTDB age-user "$UID_D" 25; npm run -s purge >/dev/null
check "demo data deleted after 24 h"    "$($TESTDB rows-for-user "$UID_D")" 0
reset_limits
echo; echo "$pass passed, $fail failed"; rm -rf "$T"; [ $fail -eq 0 ]
