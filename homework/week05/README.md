# 作业五 · Pi 实时对话与执行轨迹

在左侧向 Pi 发消息，右侧查看这次 Run 的实时轨迹。点击历史消息上方的 Run 可回看当时的模型输出、工具参数、耗时和并行关系。

![实时对话与轨迹](screenshots/live.png)

## 启动实时版

进入仓库的 homework/week05 目录。使用 Node.js 24、npm 和 Bash。首次启动需要联网安装依赖。模型请求会使用本机配置的额度。

1. 在启动终端配置 `ANTHROPIC_MODEL` 和 `ANTHROPIC_API_KEY`。兼容网关可以改用 `ANTHROPIC_AUTH_TOKEN`，同时设置服务商提供的 `ANTHROPIC_BASE_URL`。已有这些环境变量可直接启动。不要把凭据写进源码或前端。
2. 执行 `./start.sh`，自动安装锁定版本、构建 Vue 和启动 Node 服务。打开 [本机实时版](http://127.0.0.1:4175)。端口被占用时可用 `PORT=4180 ./start.sh`。按 Ctrl+C 停止。
3. 点击“新建 Session”，发送“记住工单号 T527，先读取 rules.md 和 orders.py，检查订单总价计算是否符合规则。”待执行完成，追问“工单号是什么？给出一行修复代码。”
4. 回看 Run 1，在 Turn 1 下点击 read_demo 查看输入和结果。点击“导出”保存选中的完整 Run，可在“离线查看”里导入。实际工具调用数量、并行情况和耗时由模型决定。

| 页面术语 | 本项目的计数规则 |
|---|---|
| Session · 会话 | 独立的 Pi 上下文，保存多次提问，可切换和继续 |
| Run · 一次执行 | 接受一条用户消息后调用一次 session.prompt，从接受到完成或失败。按 Session 内顺序编号 |
| Turn · 执行轮次 | 每个 turn_start 开始一个新的模型决策及关联工具执行，在新 Run 中重新计数 |
| Call · 调用 | 单个模型或工具调用，同一 Turn 可能包含多个工具 |

Session 汇总显示各 Run 用时之和，排除用户思考间隔。选中 Run 后面板单独统计其耗时和 Turn。助手消息开始时间和等待时间的口径见[设计说明](docs/design.md)。

服务只监听本机回环地址，不提供公网认证。Pi 只启用 read_demo，数据来自三个内置示例，无法通过它访问任意文件。会话历史和模型上下文以明文保存在已忽略的 local/，请勿共享该目录。发送的内容和工具结果会进入模型上下文。不要输入密钥或私人数据。

## 离线版

**直接用近期版本的 Chrome 打开 [demo.html](demo.html)**，无需安装依赖、启动服务或配置密钥。页面内置一次真实 Pi 代码审查，所有数据都在浏览器本地处理。

![运行截图](screenshots/overview.png)

## 一分钟复盘

1. 看顶部汇总。一次用户提问触发 1 个 Run、3 个 Turn、3 次模型调用和 3 次工具调用，共 7.490 秒。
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

使用 Node.js 24、npm 和本机 Chrome，前端为 Vue 3 + Vite。Python 测试不需要浏览器。

```sh
python3 -m unittest discover -s deliverables/tests -v
cd deliverables/server
npm ci
npm run check
npm test
cd ../frontend
npm ci
npm run check
npm run build
npm test
# 另一个终端保持实时服务运行，以下可选测试将消耗模型额度并写入测试会话
PI_LIVE=1 npm test
cp dist/index.html ../../demo.html
# npm run dev 仅用于离线组件开发，实时版使用 ./start.sh
```

浏览器测试读取构建后的单文件页面，并更新 screenshots/overview.png。修改内置示例后需重新构建。

## 设计和交付

- [实现说明](docs/design.md) 解释计时、轮次、并行调用和数据边界。
- [工作包](plans/WP-01-trace.md) 和 [任务设计](plans/DES-01-trace.md) 记录范围及验收标准。
- [角色流程](check/00-env/pipeline-status.md) 和 [测试记录](check/06-coverage.md) 记录课程 software-delivery Skills 的使用与结果。
