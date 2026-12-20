---
type: Fact
title: login_demo 会话测试入口
description: "- 测试文件路径:`tests/auth/test_session.py`"
tags: [login_demo, testing, session]
timestamp: 2026-12-20T13:48:18.632Z
source: session
---

# 测试入口

- 测试文件路径:`tests/auth/test_session.py`
- 运行命令(激活虚拟环境后,在项目根目录执行):`python -m pytest tests/auth/test_session.py -q`
- 覆盖范围:到期前、到期时(边界)、到期后、续期 30 分钟(`refresh_expiry(100) == 1900`)
- 最近执行结果:4 passed
- 来源 1:`tests/auth/test_session.py`(测试用例本身)
- 来源 2:`docs/testing-guide.md`(测试指南,给出运行命令)
