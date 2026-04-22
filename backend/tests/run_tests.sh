#!/usr/bin/env bash

# Manual run from project root:
# pytest backend/tests -q

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
RESULT_FILE="$SCRIPT_DIR/test_results.txt"

cd "$PROJECT_ROOT"

./.venv/bin/pytest backend/tests -q > "$RESULT_FILE" 2>&1

printf 'Test results saved to %s\n' "$RESULT_FILE"
