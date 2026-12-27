#!/usr/bin/env bash
set -eu
cd "$(dirname "$0")"
node -e 'if(+process.versions.node.split(".")[0]<24){ console.error("请使用 Node.js 24 或更高版本");process.exit(1) }'
for part in server frontend; do
  (cd "deliverables/$part"
    if ! cmp -s package-lock.json node_modules/.week05-lock; then
      npm ci --no-fund --no-audit
      cp package-lock.json node_modules/.week05-lock
    fi)
done
npm --prefix deliverables/frontend run build
exec node deliverables/server/server.ts
