#!/usr/bin/env bash
# Dev server only: compiles every route once before tests. A route hit while Next.js is still writing
# its manifests can 500 ("Unexpected end of JSON input") — a dev-server race, not an app bug.
B=${BASE_URL:-http://localhost:3012}
for p in / /login /signup /verify /forgot /reset /app /privacy /terms /contact; do curl -s -o /dev/null "$B$p"; done
for r in auth/signup auth/login auth/logout auth/verify auth/resend auth/forgot auth/reset auth/password me statements transactions transactions/bulk rules notes budgets ai/enrich export account health; do
  curl -s -o /dev/null -X GET "$B/api/$r"; curl -s -o /dev/null -X POST -H "Origin: $B" "$B/api/$r"
done
for r in statements/x transactions/x rules/x notes/x; do curl -s -o /dev/null -X DELETE -H "Origin: $B" "$B/api/$r"; done
sleep 2
echo "warm"
