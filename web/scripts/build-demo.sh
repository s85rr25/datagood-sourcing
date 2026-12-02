#!/usr/bin/env bash
# Builds the no-sign-in demo as static files in web/out, for GitHub Pages or any static host.
#   DEMO_BASE_PATH=/datagood-sourcing bash web/scripts/build-demo.sh
# The API runs in the browser in the demo, so for the build its routes move out of the router's
# way (app/api -> app/_api) and every page is built ahead of time. Both are put back afterwards.
set -euo pipefail
cd "$(dirname "$0")/.."
PAGES=$(grep -rl 'export const dynamic = "force-dynamic"' app --include=page.tsx || true)
restore() {
  [ -d app/_api ] && mv app/_api app/api
  for f in $PAGES; do sed -i.bak 's/export const dynamic = "force-static"/export const dynamic = "force-dynamic"/' "$f" && rm -f "$f.bak"; done
}
trap restore EXIT
mv app/api app/_api
for f in $PAGES; do sed -i.bak 's/export const dynamic = "force-dynamic"/export const dynamic = "force-static"/' "$f" && rm -f "$f.bak"; done
rm -rf out .next
NEXT_PUBLIC_DEMO=1 npx next build
touch out/.nojekyll
echo "Demo built in web/out"
