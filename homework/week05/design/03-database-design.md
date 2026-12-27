无需数据库。run 保存 start、end（Unix 毫秒）、turns、prompt、calls。调用保存 turn、kind、name、start、end、input、output、error。数组下标用作页面选中键。
V2 新增 sessions(id 主键, title) 和 runs(id 自增主键, sid 外键, data JSON)。按 sid、id 索引。原始 Pi 对话单独按 Session 存储，用于继续上下文。
