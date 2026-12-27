Pi JSON 流 → Python capture → 带时间的 JSONL → parse → JSON → Vue。原始记录只保存在本地。
实时版浏览器 → Node HTTP + SSE → Pi SDK；SQLite 留存运行快照，SessionManager 保存上下文。离线流程保留。
