# 验收记录

|需求|验证|结果|
|---|---|---|
|R1 汇总|test_replay、Chrome 汇总卡片|7.490 s，3 轮，模型与工具各 3 次|
|R2 计时和内容|test_replay、test_clock、详情及 JSON 切换|重放与 trace.json 字节一致，6 次耗时分别为 3246、6、4、1922、1、2311 ms|
|R3 并行与顺序|test_parallel_reverse_completion_and_error、test_invalid、Chrome 轨道|反向完成仍正确关联，工具错误保留，缺失或重复事件测试通过|
|R4 可用性|test_commands、Playwright|采集与解析入口、搜索、非法导入、正常导入、恢复示例、390 px 窄屏均通过|

Python unittest 5 项通过，coverage.py --branch 对 trace_cli.py 报告 104 条语句中 96 条执行，语句和分支综合 91%。Playwright 在本机 Chrome 上 1 项端到端测试通过。未统计 Vue 源码行和分支覆盖率，未验证其他浏览器。

## TASK-02 实时模式验收

- R5 两次真实 prompt 后第二次回复包含首次给出的 T527。重启后从 SSE 恢复 2 个 Run，第三次追问仍回答 T527。新会话为空，切回后保留历史。
- R6 同 Session 并发请求实际返回 202 和 409。各 Run 的 Turn 独立编号，工具并行完成顺序由单元测试覆盖。
- R7 Chrome 验证执行中与完成状态、工具轨迹、刷新及切换。真实回复由模型决定，每次 Turn 数可能不同。
- R8 Chrome 验证离线搜索、导入和 390 px 窄屏。模型仅开放 read_demo。
- Node 单元测试 3 项、Python 5 项、Playwright 实时和离线共 2 项通过。两端类型检查和生产构建通过。未统计新增 TypeScript 和 Vue 的行、分支覆盖率。
