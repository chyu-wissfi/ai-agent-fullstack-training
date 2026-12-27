# 从 Pi 事件到执行时间轴

参考 Week05 5-2 的 Pi 事件分析，以及 5-5 EvalLab 的 TraceHierarchy.vue。参考图上方的输入、模型、工具轨道用于定位阶段，左侧按轮分组便于扫描，右侧保留输入和输出供核对。离线单文件可独立演示。

## 时间如何计算

- trace_cli.py 按行读取标准输出，在 JSON 解析前记录毫秒时间。以启动时的 Unix 时间加单调时钟增量生成 at，避免系统校时造成倒序。忽略 message_update，读取最终 message_end 内容。
- 单次运行取 agent_start 到 agent_end 的差值。turn_start 计一轮，turn_end 结束该轮。并行区间只经过一次，不能将所有耗时相加。
- 每轮第一次助手调用以 turn_start 为起点，以助手 message_end 为终点。messageStart 另存实际观察到的 assistant message_start。示例第一轮从 16:30:16.111 到 16:30:19.357，消息开始于 16:30:19.347。若仅统计消息流会漏掉 3.236 秒等待。此口径包括轮内准备、网络和缓冲，不能用于推断服务端推理耗时或精确首 Token 延迟。
- 工具按 toolCallId 关联 tool_execution_start/end，支持交错结束。时长取事件接收时间差。所有计时都受管道缓冲和毫秒精度限制，极短操作可能显示 0 ms。
- 模型输入摘要取用户消息或前序工具结果，省略系统提示、推理过程和完整历史。模型输出保留文本和请求的工具名，工具详情显示参数与文本结果。JSON 标签显示归一化调用对象。

## 展示与边界

横轴位置为 (调用开始 − 运行开始) / 总耗时，宽度为调用耗时 / 总耗时。按开始顺序寻找已空闲的同行轨道，没有空位就新开一行。为便于点击，色块最小宽度为 6 像素。极短调用可通过列表逐一选择，以数值为准。

只处理一次完整运行，暂不合并重试和跨会话记录。采集日志需带 at 字段。页面导入的是转换后的 JSON，字段见 examples/trace.json。示例移除了会话路径、系统提示、内部标识及冗余载荷，将工具 ID 重新编号，保留原始毫秒时间和演示业务文本。

## V2 实时模式

Vue 通过 HTTP 提交消息，Node 24 后端直接调用 Pi Coding Agent SDK 1.12.0。server/pi.ts 使用独立资源加载器，不发现用户扩展或项目提示文件，仅注册 read_demo。每次 Run 按 Session 目录恢复 Pi 的消息树，先 subscribe 再 prompt，结束后 dispose。SDK 的消息文件用于模型续聊，SQLite 保存可检索的轨迹快照。实时路径无需 Python 或 Pi CLI。

- server/trace.ts 在 turn_start 插入执行中的模型条，message_update 追加文本，message_end 用完整消息替换增量并过滤思考块。工具按 ID 配对。计时采用服务端墙钟起点加单调时间差。Run 含 SDK 初始化，模型区间从 Turn 起点到助手消息结束。
- server/server.ts 在关键事件及运行中每 200 ms 保存并推送当前 Run 快照。EventSource 连接或重连时先取整个 Session 历史，再按 Run ID 更新。切换会话只关闭订阅，后台执行继续。同一 Session 并发提交返回 409。服务重启时上次未完成的 Run 标记为中断。
- frontend/src/App.vue 管理实时对话和历史选择，Trace.vue 复用离线和实时视图。上文关于一次完整运行的限制针对离线单文件导入。历史消息仅展示当前 Run 的输入摘要，完整上下文由 Pi 维护。

面向单用户课堂演示，长会话未分页，未实现自动压缩或流式取消。不要多个服务共用同一 local 目录。SQLite 快照和 Pi 日志不属于同一事务，异常断电时最后一条消息可能不一致。
