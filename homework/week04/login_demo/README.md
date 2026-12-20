# 第一题 · login_demo 项目记忆

本目录是迁移后的交付状态。会话模块来自第二题的 Python 资料，四个边界与续期测试、测试说明为作业补充。使用 Node 24 和 Python 3.9 实测。

## 当前项目

在本目录执行。首次安装用 npm ci、python3 -m venv .venv 和 .venv/bin/python -m pip install -r requirements.txt。本机已装好依赖，可直接执行以下命令。

```bash
source .venv/bin/activate
python -m pytest tests/auth/test_session.py -q
bash run.sh verify
```

pi.sh 读取 ANTHROPIC_BASE_URL、ANTHROPIC_AUTH_TOKEN、ANTHROPIC_MODEL，使用兼容 Anthropic Messages 的服务。模型配置只保存变量引用。执行 ./pi.sh 可交互操作。每次 bash run.sh 调用独立进程，不带 --continue 或 --resume。模型会收到插件注入的记忆提示，核验依据是实际 search、read 和文件读取回执。

## 从头复现

在本目录运行以下命令，在临时副本中建立独立记忆库，不改变已提交的结果。需要已安装依赖和上述环境变量。

```bash
set -e
work=$(mktemp -d)
cp -R app docs tests *.py *.sh package*.json "$work/"
ln -s "$PWD/node_modules" "$work/node_modules"
ln -s "$PWD/.venv" "$work/.venv"
(
  cd "$work"
  mv tests/auth/test_session.py tests/test_session.py
  python3 -c 'from pathlib import Path; p=Path("docs/testing-guide.md"); p.write_text(p.read_text().replace("tests/auth/", "tests/"))'
  .venv/bin/python -m pytest tests/test_session.py -q
  bash run.sh write
  bash run.sh read
  bash migrate.sh
  bash run.sh temp
  bash run.sh delete
  bash run.sh verify
  .venv/bin/python check.py
)
```

## 调用机制

pi.sh 显式加载 pi-okf 与 pi-okf-memory。前者提供知识包工具，后者注册本实验的记忆工具。两者使用的 OKF 版本不同，本实验只让 memory 管理 okf/，不对其运行另一个插件的初始化。OKF_MEMORY_ROOT 指向当前项目的 okf/，PI_CODING_AGENT_DIR 指向 .pi-home/，彼此独立。

run.sh 限定每轮可调用工具。模型选工具并生成参数，pi 执行插件并把返回值送回模型。记忆更新使用同标题、同类型、同小节的 okf_remember。sync_summary.py 检查正文后同步旧描述与目录。删除实验只对临时 ScratchProbe 使用 delete_file=true，操作历史仍保留在 log.md。

memory-results 中的输出由 report.py 和 export.py 从本地事件生成。由于模型选择工具存在变化，复现时可通过 check.py 检查实际调用顺序与最终文件。
