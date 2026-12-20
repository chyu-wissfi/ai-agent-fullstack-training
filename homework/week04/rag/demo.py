"""从本目录运行 python demo.py build|query|update。"""
import argparse
import os
import pickle
import re
import shutil
from pathlib import Path

import httpx
from rag.docload import load_all
from rag.hybrid import BM25Retriever, rrf_fuse
from rag.store import build_and_save, chunk_documents, load_index, bm25_path

ROOT = Path(__file__).resolve().parent
STORE = ROOT / "storage"
CURRENT = STORE / "corpus"
QUESTION = "登录会话的有效期是多少分钟？"
RULE = "docs/session-rules.md"


def build(update=False):
    old = set()
    if update:
        old = set(load_index(STORE).docstore.docs)
    shutil.copytree(ROOT / "corpus", CURRENT, dirs_exist_ok=True)
    if update:
        for path in CURRENT.rglob("*"):
            if path.is_file():
                text = path.read_text(encoding="utf8")
                path.write_text(text.replace("30 分钟", "20 分钟")
                                .replace("30 * 60", "20 * 60"), encoding="utf8")
    docs = load_all(CURRENT)
    nodes = chunk_documents(docs)
    build_and_save(nodes, STORE)
    bm25_path(STORE).write_bytes(pickle.dumps(BM25Retriever(nodes)))
    print(f"login_demo | {len(docs)} 份资料 | {len(nodes)} 个节点 | BGE-small-zh 512 维 + BM25")
    print("保存至 storage/，当前资料在 storage/corpus/")
    sample = next(n for n in nodes if n.metadata["file_path"] == RULE and "管理后台" in n.text)
    print(sample.node_id, RULE, sample.text, sep="\n")
    check(load_index(STORE), read_bm25(), old)


def read_bm25():
    # 仅加载自己在本机生成的索引。
    return pickle.loads(bm25_path(STORE).read_bytes())


def check(index, bm, old):
    docs = index.docstore.docs
    ids = set(index.vector_store.data.embedding_dict)
    if ids != set(docs) or ids != {n.node_id for n in bm.nodes} or ids & old:
        raise ValueError("索引节点不一致或仍有旧 ID")
    for n in bm.nodes:
        if docs[n.node_id].text != n.text or docs[n.node_id].metadata != n.metadata:
            raise ValueError("两路节点内容不一致")
        if old and re.search(r"30\s*(分钟|\*\s*60)|1800", n.text):
            raise ValueError(n.metadata["file_path"])
    print(f"核验通过 | 向量与 BM25 的 {len(ids)} 个 ID、正文及来源一致")
    if old:
        print(f"旧节点 {len(old)} 个，残留 ID 0 个，旧登录有效期分块 0 个")


def generate(hits):
    evidence = "\n".join(f"[{i}] {h.node.metadata['file_path']} {h.node.text}"
                         for i, h in enumerate(hits, 1))
    model = os.environ["ANTHROPIC_MODEL"]
    token = os.environ["ANTHROPIC_AUTH_TOKEN"]
    response = httpx.post(os.environ["ANTHROPIC_BASE_URL"].rstrip("/") + "/v1/messages",
        headers={"authorization": "Bearer " + token, "anthropic-version": "2023-06-01"},
        json={"model": model, "max_tokens": 1024, "messages": [{"role":"user",
              "content": f"仅依据以下证据用一句中文回答，优先引用 session-rules.md 原文，只回答一次时长，使用纯文本，禁止 Markdown，句末标注对应编号如[1]。问题：{QUESTION}\n{evidence}"}]},
        timeout=90)
    response.raise_for_status()
    answer = "".join(b["text"] for b in response.json()["content"] if b["type"] == "text").strip()
    print(model, answer)
    refs = re.findall(r"\[(\d+)\]", answer)
    ttl = re.search(r"管理后台的登录会话有效期为 (\d+) 分钟", (CURRENT/RULE).read_text())[1]
    if not refs or set(re.findall(r"(\d+)\s*分钟", answer)) != {ttl}:
        raise ValueError("回答缺少引用或有效期与当前规则不符")
    for ref in refs:
        if not 1 <= int(ref) <= len(hits):
            raise ValueError("引用越界")
        n = hits[int(ref)-1].node
        line = next(line for line in n.text.splitlines() if f"{ttl} 分钟" in line and "登录会话" in line)
        print(f"[{ref}]", n.metadata["file_path"], line)


def query():
    index, bm = load_index(STORE), read_bm25()
    check(index, bm, set())
    print(QUESTION)
    vector = index.as_retriever(similarity_top_k=20).retrieve(QUESTION)
    keyword = bm.retrieve(QUESTION, 20)
    hybrid = rrf_fuse([vector, keyword])
    for name, hits in [("Vector", vector), ("BM25", keyword), ("RRF", hybrid)]:
        print(name, "Top 5")
        for i, h in enumerate(hits[:5], 1):
            n = h.node
            print(f"[{i}] {h.score:.4f} {n.node_id[:8]} {n.metadata['file_path']} {' '.join(n.text.split())[:32]}")
    generate(hybrid)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("action", choices=["build", "query", "update"])
    action = parser.parse_args().action
    if action != "query":
        build(action == "update")
    if action != "build":
        query()
