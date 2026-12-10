#!/bin/bash
# NAHOM Maestro test runner
# Usage: ./run-tests.sh [flow_file_or_folder]
#        ./run-tests.sh                       — run all flows
#        ./run-tests.sh flows/03_dashboard    — run single flow

set -e

export JAVA_HOME="$HOME/java/jdk-17.0.21.1+2/Contents/Home"
export PATH="$JAVA_HOME/bin:$HOME/.maestro/bin:$PATH"
export MAESTRO_CLI_NO_ANALYTICS=1
export MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
export MAESTRO_DRIVER_STARTUP_TIMEOUT=180000

TARGET="${1:-flows/}"
TIMESTAMP=$(date +%Y%m%d_%H%M%S)
REPORT="reports/results_${TIMESTAMP}.xml"

echo "=================================="
echo "NAHOM Maestro UI Tests"
echo "Target:  $TARGET"
echo "Report:  $REPORT"
echo "=================================="

# Ensure NAHOM app is running on simulator
xcrun simctl launch booted com.atominosconsulting.nahom 2>/dev/null || true

maestro test "$TARGET" \
  --format junit \
  --output "$REPORT"

echo ""
echo "=================================="
echo "Done. Report: $REPORT"
echo "Screenshots: screenshots/"
echo "=================================="
