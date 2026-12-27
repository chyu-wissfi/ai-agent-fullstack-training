CLI 支持 capture 和 parse。浏览器只读取本地 JSON，要求时间有序且落在运行区间，异常时保留当前视图。
V2 GET /api/sessions 列表，POST 同路径新建，GET /api/:id 订阅 SSE，POST 同路径提交 prompt。每个 Session 同时只允许一个 Run。
