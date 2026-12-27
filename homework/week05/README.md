# 作业五 · Agent 对话轨迹

**直接用近期版本的 Chrome 打开 [demo.html](demo.html)**，无需安装依赖、启动服务或配置密钥。页面内置一次真实 Pi 代码审查，所有数据都在浏览器本地处理。

![运行截图](screenshots/overview.png)

## 一分钟复盘

1. 看顶部汇总。一次用户提问触发 3 轮、3 次模型调用和 3 次工具调用，共 7.490 秒。
2. 点击紫色模型条或橙色工具条。下方按轮次列出名称、摘要、开始时间与时长，详情区可切换到单次调用的 JSON。所有时刻按 UTC+8 显示。
3. 比较第一轮的两条工具轨道。读取 rules.md 用了 6 ms，读取 orders.py 用了 4 ms，后者在前者开始 2 ms 后启动，两者同时结束。实际只经过 6 ms。
4. 搜索“单价”查看相关输入与输出。搜索仅筛选列表，时间轴保留完整上下文。最后一轮给出了订单总价漏乘数量的修复建议。
5. 用“导入 JSON”打开 [trace.json](examples/trace.json) 或自己生成的同结构文件。“恢复示例”可返回内置记录。

## 重放或采集

以下命令从 homework/week05 执行。Python 3.9+，只依赖标准库。可直接重放已脱敏的 [事件日志](examples/events.jsonl)。

```sh
mkdir -p local
python3 deliverables/trace_cli.py parse examples/events.jsonl local/replay.json
cmp examples/trace.json local/replay.json
```

可选的真实采集需要安装并配置好 Pi CLI 和模型，可能产生模型费用。用 Pi 1.10.0 验证过 JSON 事件格式。以下示例限制内置工具为只读，执行前请确认 README 可提供给所配置的模型。

```sh
mkdir -p local
pi --mode json --no-session --no-extensions --no-skills --no-context-files --no-prompt-templates --tools read -p '读取 README.md 并简述这个工具的用途' \
  | python3 deliverables/trace_cli.py capture local/events.jsonl local/trace.json
```

导入生成的 local/trace.json。采集时日志路径必须尚不存在，重复运行请换名。旧版无 at 字段的 JSONL 缺少计时依据，需重新采集。原始日志可能包含系统提示、路径、密钥与代码，转换结果也保留参数及文本。请勿提交 local/，对外分享前手动检查和脱敏。

## 开发与测试

使用 Node.js 22.12+、npm 和本机 Chrome，前端为 Vue 3 + Vite。Python 测试不需要浏览器。

```sh
python3 -m unittest discover -s deliverables/tests -v
cd deliverables/frontend
npm ci
npm run build
npm test
cp dist/index.html ../../demo.html
# 本地开发可运行 npm run dev
```

浏览器测试读取构建后的单文件页面，并更新 screenshots/overview.png。修改内置示例后需重新构建。

## 设计和交付

- [实现说明](docs/design.md) 解释计时、轮次、并行调用和数据边界。
- [工作包](plans/WP-01-trace.md) 和 [任务设计](plans/DES-01-trace.md) 记录范围及验收标准。
- [角色流程](check/00-env/pipeline-status.md) 和 [测试记录](check/06-coverage.md) 记录课程 software-delivery Skills 的使用与结果。
