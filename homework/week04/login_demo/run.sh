#!/bin/bash
set -eu
cd "$(dirname "$0")"
case "$1" in
write) prompt='先搜索 login_demo，再读取 tests/test_session.py 和 docs/testing-guide.md。将测试路径、命令、两处来源写入 Fact，标题 login_demo 会话测试入口，正文使用 # 测试入口 小节。';;
read|verify) prompt='先用 okf_search 搜 login_demo，再 okf_read 会话测试入口，最后用 read 读取记忆指向的测试源码与说明，列出核对结果。';;
update) prompt='先搜索 login_demo 并读取原记录。读取 docs/testing-guide.md 和 tests/auth/test_session.py，刚执行新命令 '"${TEST_RESULT:?请通过 migrate.sh 执行}"'。用 okf_remember 同标题同小节更新原 Fact 的路径、命令、来源和结果，不保留旧路径。';;
temp) prompt='搜索后用 okf_remember 新建临时 Fact 标题 ScratchProbe，内容为 # 探针 下写 蓝色试验标记，仅供删除验证。';;
delete) prompt='只硬删除 ScratchProbe 临时记录，先搜索确认ID再 okf_forget 删除文件，再搜索 ScratchProbe 确认，禁止删除其他记忆。';;
esac
tools=read,okf_search,okf_read
case "$1" in delete) tools+=,okf_forget;; write|update|temp) tools+=,okf_remember;; esac
./pi.sh -p --mode json --tools "$tools" "$prompt 简短中文回复，含ID。" > ".pi-home/$1.events"
.venv/bin/python report.py "$1"
