#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
archive=phase-4-6-results.zip
[ ! -e "$archive" ]
zip -q -r "$archive" \
  docs/PHASE4_REPORT.md docs/PHASE5_REPORT.md docs/PHASE6_REPORT.md docs/FINAL_REPORT.md \
  docs/PROJECT_PROGRESS.md docs/BASELINE.md docs/PHASE3_REPORT.md docs/ENDPOINT_VERIFICATION.md \
  comparison.csv performance-test migrations scripts/profiling.sh scripts/run-phase2.sh \
  scripts/phase4-functional.php scripts/analyze-phase3.mjs scripts/compare-phase6.mjs scripts/render-phase6-evidence.mjs \
  results/20261226T080510Z/baseline results/20261226T080510Z/profiling \
  results/20261226T094032Z/baseline results/20261226T094032Z/profiling \
  results/20261226T100841Z/baseline results/20261226T100841Z/profiling \
  results/phase3-20261226T090927Z results/phase4 \
  evidence/phase2-20261226T080510Z evidence/phase2-20261226T094032Z \
  evidence/phase3-20261226T090927Z evidence/phase6 \
  -x '*.sql.gz' '*.tar.gz' '*.sha256' '*.html' '*.stop' '*/.env*'
unzip -tq "$archive"
