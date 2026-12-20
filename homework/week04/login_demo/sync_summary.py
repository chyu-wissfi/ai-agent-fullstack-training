"""pi-okf-memory 0.1.1 merges sections but may retain the original description."""
from pathlib import Path

record = next(Path("okf/fact").glob("login-demo*.md"))
old, new = "tests/test_session.py", "tests/auth/test_session.py"
body = record.read_text().split("---\n", 2)[2]
if old in body or f"python -m pytest {new} -q" not in body:
    raise SystemExit("原记忆正文尚未正确更新")
for path in (record, Path("okf/index.md")):
    text = path.read_text()
    if old in text:
        path.write_text(text.replace(old, new))
        print("同步摘要", path)
