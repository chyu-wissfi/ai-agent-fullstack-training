import type { AgentSessionEvent } from "@earendil-works/pi-coding-agent";

type Call = {
  turn: number;
  kind: "tool" | "model";
  name: string;
  start: number;
  end: number;
  input: unknown;
  output: string;
  error: boolean;
  pending: boolean;
  messageStart?: number;
};
export function begin(prompt: string, start = Date.now()) {
  return {
    prompt,
    start,
    end: start,
    turns: 0,
    calls: [] as Call[],
    answer: "",
    status: "running",
    notice: "",
  };
}
export type Run = ReturnType<typeof begin>;

export function tick(run: Run, now: number) {
  run.end = Math.max(now, run.end);
  for (const call of run.calls) if (call.pending) call.end = run.end;
}

export function finish(run: Run, now: number, notice = "") {
  tick(run, now);
  for (const c of run.calls)
    if (c.pending) {
      c.pending = false;
      c.error = true;
    }
  run.notice = notice || run.notice;
  run.status = run.notice ? "failed" : "done";
}

// One listener per accepted prompt. Attribute waiting for the first chunk to its Turn.
export function listener(run: Run, model: string) {
  let current: Call | undefined;
  let context = run.prompt;
  const tools = new Map<string, Call>();
  return (e: AgentSessionEvent, now: number) => {
    tick(run, now);
    const base = {
      start: run.end,
      end: run.end,
      error: false,
      pending: true,
      output: "",
    };
    switch (e.type) {
      case "turn_start":
        current = {
          ...base,
          kind: "model",
          name: model,
          turn: ++run.turns,
          input: context,
        };
        context = "";
        run.answer = "";
        run.calls.push(current);
        break;
      case "message_start":
        if (current && e.message.role === "assistant")
          current.messageStart = run.end;
        break;
      case "message_update":
        if (current && e.assistantMessageEvent.type === "text_delta") {
          current.output += e.assistantMessageEvent.delta;
          run.answer = current.output;
        }
        break;
      case "message_end": {
        const msg = e.message;
        if (!current || msg.role !== "assistant") break;
        current.pending = false;
        current.error = ["error", "aborted"].includes(msg.stopReason);
        if (current.error)
          run.notice = "模型调用失败，请检查模型配置、网络或额度。";
        current.output = msg.content
          .map((p) =>
            p.type === "text"
              ? p.text
              : p.type === "toolCall"
                ? "→ " + p.name
                : "",
          )
          .filter(Boolean)
          .join("\n");
        run.answer = current.output;
        break;
      }
      case "tool_execution_start": {
        const c: Call = {
          ...base,
          turn: run.turns,
          kind: "tool",
          name: e.toolName,
          input: e.args,
        };
        run.calls.push(c);
        tools.set(e.toolCallId, c);
        break;
      }
      case "tool_execution_end": {
        const c = tools.get(e.toolCallId);
        if (!c) break;
        c.pending = false;
        c.error = e.isError;
        c.output = e.result.content
          .map((p: { text?: string }) => p.text || "")
          .join("\n");
        context += c.name + ": " + c.output + "\n";
        tools.delete(e.toolCallId);
        break;
      }
    }
  };
}
