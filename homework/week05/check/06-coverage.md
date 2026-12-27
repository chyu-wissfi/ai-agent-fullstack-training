# 验收记录

|需求|验证|结果|
|---|---|---|
|R1 汇总|test_replay、Chrome 汇总卡片|7.490 s，3 轮，模型与工具各 3 次|
|R2 计时和内容|test_replay、test_clock、详情及 JSON 切换|重放与 trace.json 字节一致，6 次耗时分别为 3246、6、4、1922、1、2311 ms|
|R3 并行与顺序|test_parallel_reverse_completion_and_error、test_invalid、Chrome 轨道|反向完成仍正确关联，工具错误保留，缺失或重复事件测试通过|
|R4 可用性|test_commands、Playwright|采集与解析入口、搜索、非法导入、正常导入、恢复示例、390 px 窄屏均通过|

Python unittest 5 项通过，coverage.py --branch 对 trace_cli.py 报告 104 条语句中 96 条执行，语句和分支综合 91%。Playwright 在本机 Chrome 上 1 项端到端测试通过。未统计 Vue 源码行和分支覆盖率，未验证其他浏览器。
