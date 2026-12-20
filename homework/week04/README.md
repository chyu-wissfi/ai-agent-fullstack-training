# Week04 作业 · 登录会话的长期记忆与混合检索

| 作业 | 建库或写入 | 查询与核对 | 更新验证 |
|---|---|---|---|
| [第一题 · pi 项目长期记忆](login_demo/README.md) | [写入记忆](memory-results/write.png) | [新会话读取](memory-results/read.png) | [迁移测试并更新](memory-results/update.png) |
| [第二题 · LlamaIndex RAG](rag/demo.py) | [建立双路索引](results/build.png) | [三路 Top 5 与回答](results/query.png) | [更新为 20 分钟](results/update.png) |

## 项目结构

```text
homework/week04/
├── login_demo/           第一题，pi 与 OKF 插件
│   ├── app/              会话源码
│   ├── tests/auth/       迁移后的测试
│   ├── docs/             测试说明
│   ├── okf/              记忆正文、索引与变更历史
│   └── pi.sh             pi 启动脚本
├── memory-results/       第一题截图与会话记录
├── rag/                  第二题，LlamaIndex 混合检索
│   ├── corpus/           30 分钟基线资料
│   ├── rag/              分块、向量、BM25 和 RRF
│   └── demo.py           建库、查询与更新入口
└── results/              第二题截图与运行日志
```

## 第一题 · pi 项目长期记忆

[运行与复现步骤](login_demo/README.md) · [持久化记录](login_demo/okf/fact/login-demo-会话测试入口.md) · [删除验证](memory-results/delete.png) · [六次会话检查](memory-results/check.txt)

测试迁移至 `tests/auth/test_session.py`，4 个用例全部通过。临时记忆删除后再次搜索无匹配，原测试入口记录仍可读取。截图为实际运行输出排版后的页面。

## 第二题 · 登录会话混合检索

在 rag 目录运行，实测 Python 3.12。复用 course_code/week04/4-6/rag 的加载、切分、BGE、向量存储与 RRF，改为持久化完整 BM25 检索器。仅加载自己生成的 pickle。

```bash
cd homework/week04/rag
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python demo.py build
python demo.py query
python demo.py update
```

首次运行需要下载 BAAI/bge-small-zh-v1.5。查询和更新使用环境变量 ANTHROPIC_BASE_URL（不含 /v1）、ANTHROPIC_AUTH_TOKEN、ANTHROPIC_MODEL。向配置的 Messages API 发送问题与融合前五条课程证据。不要提交密钥。也可以直接使用课程 4-6/rag/.venv 的 Python。

corpus 为 30 分钟基线，只选 app、docs、tables。build 将其复制到 storage/corpus 并覆盖建库。update 在副本中同步修改规则、FAQ、测试说明、支付对照、源码和表格，重建并从磁盘读回两路索引，对比全部节点 ID、正文、来源，检测旧时长，再查询。再次 query 使用 20 分钟版本。重新 build 恢复基线。

每个 Node 保存一段正文、来源元数据和唯一 ID。两路各取 20 条候选，按 ID 汇总 1/(60+排名)，显示各自前五。引用编号对应 RRF 排名。results 下的 txt 为标准输出，PNG 为相同输出排版后的网页截图。每次重建生成新的节点 ID。
