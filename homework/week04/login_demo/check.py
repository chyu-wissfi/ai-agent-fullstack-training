"""Check the persisted facts and actual tool calls from separate pi processes."""
import json
from pathlib import Path


def trace(stage):
    events = [json.loads(s) for s in Path(f'.pi-home/{stage}.events').read_text().splitlines()]
    calls = [e for e in events if e['type'] == 'tool_execution_end' and not e.get('isError')]
    return events[0]['id'], calls


sessions = set()
for stage, expected in [('write','okf_remember'), ('read','okf_read'), ('update','okf_remember'),
                        ('temp','okf_remember'), ('delete','okf_forget'), ('verify','okf_read')]:
    sid, calls = trace(stage)
    assert sid not in sessions
    sessions.add(sid)
    names = [e['toolName'] for e in calls]
    assert expected in names and 'okf_search' in names, names
    if stage in ('read', 'verify'):
        assert names.index('okf_search') < names.index('okf_read') < names.index('read')
        assert names.count('read') >= 2
    if stage == 'delete':
        assert 'okf_search' in names[names.index('okf_forget')+1:]
    print(stage, sid, ' → '.join(names))
root = Path('okf')
record = next((root/'fact').glob('login-demo*.md'))
new = 'tests/auth/test_session.py'
old = 'tests/test_session.py'
assert Path(new).is_file() and not Path(old).exists()
for p in (record, root/'index.md', Path('docs/testing-guide.md')):
    assert old not in p.read_text(), p
assert f'python -m pytest {new} -q' in record.read_text()
assert 'scratchprobe' not in (root/'index.md').read_text().lower()
assert not list(root.rglob('scratchprobe.md'))
print('PASS', record.resolve())
