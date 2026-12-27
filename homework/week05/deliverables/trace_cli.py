"""Timestamp a Pi JSON stream, or convert a timestamped log to one trace."""
import argparse
import json
import sys
import time
from pathlib import Path


def capture(lines, log):
    epoch, origin = time.time_ns(), time.monotonic_ns()
    for line in lines:
        stamp = (epoch + time.monotonic_ns() - origin) // 1_000_000
        event = json.loads(line)
        if event["type"] != "message_update":
            log.write(json.dumps(dict(event, at=stamp), ensure_ascii=False) + "\n")


def content(message):
    parts = message.get("content", [])
    if isinstance(parts, str):
        return parts
    return "\n".join(p.get("text", "") if p["type"] == "text" else
                     f"→ {p.get('name')}" for p in parts if p["type"] in ("text", "toolCall"))


def parse(events):
    run = dict(prompt="", calls=[], turns=0)
    pending = {}
    active = False
    last = 0
    context = ""
    for event in events:
        kind = event["type"]
        if kind in ("session", "agent_settled", "message_update"):
            continue
        at = event.get("at")
        if not isinstance(at, int) or at < last:
            raise ValueError("缺少 at 毫秒时间戳或事件乱序，请使用 capture 重新采集")
        last = at
        if kind == "agent_start":
            if "start" in run:
                raise ValueError("仅支持一次运行")
            run["start"] = at
        elif "start" not in run or "end" in run:
            continue
        elif kind == "agent_end":
            if active or pending:
                raise ValueError("存在未结束的轮次或调用")
            run["end"] = at
        elif kind == "turn_start":
            if active:
                raise ValueError("重复的轮次开始事件")
            active = True
            turn_at = at
            first_model = True
            run["turns"] += 1
        elif kind == "turn_end":
            if pending or not active:
                raise ValueError("轮次或调用不完整")
            active = False
        elif kind == "message_end" and event["message"]["role"] == "user":
            context = run["prompt"] = content(event["message"])
        elif active and kind in ("message_start", "message_end", "tool_execution_start", "tool_execution_end"):
            model = kind.startswith("message")
            msg = event.get("message", {})
            if model and msg["role"] != "assistant":
                continue
            key = ("model", None) if model else ("tool", event["toolCallId"])
            if kind.endswith("_start"):
                if key in pending:
                    raise ValueError("重复的调用")
                call = dict(turn=run["turns"], kind=key[0], start=at,
                            name=msg.get("model") or "LLM" if model else event["toolName"],
                            input=context if model else event.get("args", {}))
                if model:
                    call["messageStart"] = at
                    if first_model:
                        call["start"] = turn_at
                        first_model = False
                pending[key] = call
                run["calls"].append(call)
                if model:
                    context = ""
            else:
                call = pending.pop(key)
                if model:
                    call["name"] = msg.get("model") or call["name"]
                    output = content(msg) or msg.get("errorMessage", "")
                    failed = msg.get("stopReason") in ("error", "aborted")
                else:
                    output = content(event["result"])
                    context += f"{call['name']}: {output}\n"
                    failed = event.get("isError", False)
                call.update(end=at, output=output, error=failed)
    if "end" not in run or not run["calls"]:
        raise ValueError("缺少完整运行或调用记录")
    return run


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["capture", "parse"])
    parser.add_argument("log", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    if args.log.resolve() == args.output.resolve():
        parser.error("日志与输出路径必须不同")
    try:
        if args.mode == "capture":
            with args.log.open("x", encoding="utf8") as log:
                capture(sys.stdin, log)
        with args.log.open(encoding="utf8") as log:
            run = parse(map(json.loads, log))
        args.output.write_text(json.dumps(run, indent=2, ensure_ascii=False) + "\n", encoding="utf8")
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        parser.error(f"无法处理记录：{exc}")


if __name__ == "__main__":
    main()
