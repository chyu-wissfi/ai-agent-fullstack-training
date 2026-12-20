"""Export pi session events as readable evidence pages."""
import html
import json
import subprocess
import sys
from pathlib import Path

out = Path('../memory-results')
out.mkdir(exist_ok=True)
for stage, title in [('write','持久化测试入口'), ('read','新会话核对测试入口'), ('update','迁移后更新原记录'), ('delete','删除临时记录'), ('verify','更新后重新查询'), ('temp','创建临时记录')]:
    source = Path(f'.pi-home/{stage}.events')
    if not source.exists():
        continue
    events = [json.loads(s) for s in source.read_text().splitlines()]
    log = subprocess.check_output([sys.executable,'report.py',stage],text=True)
    (out/f'{stage}.txt').write_text(log)
    rows = []
    for e in events:
        if e['type']=='tool_execution_end':
            result = e['result']
            text = result['content'][0]['text']
            detail = result.get('details', {})
            if e['toolName']=='read':
                text = ' '.join(text.split())[:90]
            if e['toolName']=='okf_remember':
                text += '\n' + detail.get('filePath','')
            rows.append('<div><b>'+e['toolName']+'</b>'+html.escape(text[:330])+'</div>')
    answers = [p['text'] for e in events if e['type']=='message_end' and e['message']['role']=='assistant' for p in e['message']['content'] if p['type']=='text']
    body = ''.join(rows)
    if answers:
        body += '<div><b>pi 回答</b>'+html.escape(answers[-1])+'</div>'
    if stage=='update':
        body += '<div><b>pytest</b>'+html.escape((out/'pytest.txt').read_text())+'</div>'
    page = f"""<meta charset=utf-8><style>body{{background:#101d30;color:#edf5fc;margin:32px;font:19px/1.45 Menlo,sans-serif}}h2{{color:#93c5fd}}div{{margin:14px 0;display:grid;grid-template-columns:180px auto;white-space:pre-wrap;overflow-wrap:anywhere;border-top:1px solid #345;padding-top:12px}}b{{color:#52eac9}}</style><h2>login_demo　/　{title}</h2>π　Session　{events[0]['id']}{body}"""
    (out/f'{stage}.html').write_text(page)
