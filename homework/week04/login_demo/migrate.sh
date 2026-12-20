#!/bin/bash
set -eu
cd "$(dirname "$0")"
source .venv/bin/activate
mkdir -p tests/auth
if test -f tests/test_session.py; then
  test ! -e tests/auth/test_session.py
  mv tests/test_session.py tests/auth/
  python - <<'PY'
from pathlib import Path
p = Path('docs/testing-guide.md')
p.write_text(p.read_text().replace('tests/test_session.py', 'tests/auth/test_session.py'))
PY
fi
result=$(python -m pytest tests/auth/test_session.py -q) || { echo "$result"; exit 1; }
echo "$result"
export TEST_RESULT="$result"
bash run.sh update
python sync_summary.py
