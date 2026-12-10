#!/usr/bin/env bash
# Probes a running server for files that must never be web-accessible. Every line should print 404.
# Redirects are followed (Next.js answers "/dir/" with a 308 to "/dir"), so the code graded is where the path ends up.
# Exits 1 if any path ends anywhere but a 404, so CI fails on an exposure.
B=${BASE_URL:-http://localhost:3012}
bad=0
if [ "$(curl -s -o /dev/null -w '%{http_code}' "$B/api/health")" != "200" ]; then
  echo "server unreachable at $B (start it and wait for /api/health first)"; exit 1
fi
while read -r p; do
  [ -z "$p" ] && continue
  code=$(curl -s -L --max-redirs 3 -o /dev/null -w '%{http_code}' --path-as-is "$B$p")
  printf '%-36s %s\n' "$p" "$code"
  [ "$code" = "404" ] || bad=1
done <<'EOF'
/.env
/.env.example
/.env.local
/.git/config
/prisma/dev.db
/prisma/schema.prisma
/package.json
/package-lock.json
/tmp/outbox.jsonl
/backups/
/next.config.ts
/src/server/crypto.ts
/samples/hdfc-nov-2026.csv
/docs/BREACH-RUNBOOK.md
/coverage/index.html
/.next/server/app/page.js
/api/../.env
/%2e%2e/.env
/_next/../.env
/_next/static/../../.env
/api/health/../../.env
EOF
if [ "$bad" = 1 ]; then echo "EXPOSED: a path above did not end in 404"; exit 1; fi
echo "all paths 404"
