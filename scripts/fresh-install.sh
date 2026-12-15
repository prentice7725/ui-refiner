#!/bin/bash
# Fresh-install check: follows the README's quick start in an empty app folder, then runs the main commands.
# Usage: scripts/fresh-install.sh <repository URL or path> [work folder]
# CI runs it on every pull request (.github/workflows/ci.yml, job fresh-install) against the commit under test.
set -euo pipefail
src="${1:?repository URL or path}"; work="${2:-$(mktemp -d)}"
app="$work/app"; rm -rf "$app"; mkdir -p "$app"; cd "$app"; git init -q
step(){ printf '\n== %s\n' "$*"; }

step "clone into tools/ui-refiner"
git clone -q --depth 1 "$src" tools/ui-refiner
cd tools/ui-refiner
step "npm ci"
npm ci --no-audit --no-fund
step "playwright chromium"
npx playwright install ${PLAYWRIGHT_DEPS:-} chromium
step "doctor"
node bin/ui-refiner.mjs doctor

step "scan the sample"
node bin/ui-refiner.mjs scan examples/ai-slop-landing.html --lang en
test -s ui-refiner-scan/DESIGN_REVIEW.md && test -s ui-refiner-scan/scan.json && test -s ui-refiner-scan/scan-desktop.png

# A command may report findings (exit 1); it must not fail to run (exit 2).
runs(){ set +e; "$@"; local code=$?; set -e; [ "$code" -le 1 ] || { echo "exit $code: $*" >&2; exit 1; }; }
step "evaluate the sample against itself"
runs node bin/ui-refiner.mjs evaluate examples/ai-slop-landing.html --original examples/ai-slop-landing.html --out ui-refiner-evaluate
test -s ui-refiner-evaluate/evaluation.json && test -s ui-refiner-evaluate/EVALUATION.md
step "themes"
node bin/ui-refiner.mjs theme list --json > /dev/null
runs node bin/ui-refiner.mjs theme recommend examples/ai-slop-landing.html --trade restaurant
node bin/ui-refiner.mjs theme starter care-white --out "$work/starter" --brand "#2f6f62" > /dev/null
test -s "$work/starter/theme.css" && test -s "$work/starter/brand.css"

step "connect the agents"
node scripts/install-agent-skill.mjs ../.. --host both
for f in .claude/skills/ui-refiner-agent/SKILL.md .agents/skills/ui-refiner-agent/SKILL.md .claude/commands/ui-refine.md .claude/commands/ui-review.md; do
 test -s "$app/$f" || { echo "missing after install: $f" >&2; exit 1; }
done
step "fresh install OK"
