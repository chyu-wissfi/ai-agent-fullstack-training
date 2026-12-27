import { test } from "node:test";
import assert from "node:assert/strict";
import { begin, listener, finish, tick } from "./trace.ts";
import type { AgentSessionEvent } from "@earendil-works/pi-coding-agent";

function fixture() {
  const run = begin("订单", 100);
  const consume = listener(run, "test");
  const emit = (time: number, type: string, fields: object = {}) =>
    consume({ type, ...fields } as AgentSessionEvent, time);
  return { run, emit };
}
test("Run 包含多个 Turn，流式文本由最终消息收口", () => {
  const { run, emit } = fixture();
  emit(110, "turn_start");
  emit(120, "message_start", { message: { role: "assistant" } });
  emit(125, "message_update", {
    assistantMessageEvent: { type: "text_delta", delta: "读取" },
  });
  assert.equal(run.answer, "读取");
  emit(130, "message_end", {
    message: {
      role: "assistant",
      content: [{ type: "toolCall", name: "read_demo" }],
    },
  });
  for (const id of ["a", "b"])
    emit(140, "tool_execution_start", {
      toolCallId: id,
      toolName: "read_demo",
      args: { path: id },
    });
  for (const [id, time] of [
    ["b", 150],
    ["a", 170],
  ] as const)
    emit(time, "tool_execution_end", {
      toolCallId: id,
      isError: id === "b",
      result: { content: [{ text: id }] },
    });
  emit(180, "turn_start");
  emit(220, "message_end", {
    message: { role: "assistant", content: [{ type: "text", text: "结论" }] },
  });
  finish(run, 222);
  assert.equal(run.turns, 2);
  assert.equal(run.answer, "结论");
  assert.deepEqual(
    run.calls.map((c) => [c.turn, c.end, c.error]),
    [
      [1, 130, false],
      [1, 170, false],
      [1, 150, true],
      [2, 220, false],
    ],
  );
  assert.equal(run.calls[3].input, "read_demo: b\nread_demo: a\n");
  assert.equal(run.calls[0].messageStart, 120);
  assert.equal(fixture().run.turns, 0);
});
test("中断时关闭未完成的调用", () => {
  const { run, emit } = fixture();
  emit(101, "turn_start");
  tick(run, 110);
  assert.equal(run.calls[0].pending, true);
  finish(run, 115, "中断");
  assert.equal(run.status, "failed");
  assert.equal(run.calls[0].end, 115);
  assert.equal(run.calls[0].error, true);
  assert.equal(run.calls[0].pending, false);
});
test("模型错误不回传原始凭据", () => {
  const { run, emit } = fixture();
  emit(101, "turn_start");
  emit(109, "message_end", {
    message: {
      role: "assistant",
      stopReason: "error",
      content: [],
      errorMessage: "private",
    },
  });
  finish(run, 110);
  assert.equal(run.status, "failed");
  assert(!JSON.stringify(run).includes("private"));
});
