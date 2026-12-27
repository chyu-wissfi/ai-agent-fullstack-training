import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Type } from "typebox";
import {
  createAgentSession,
  createExtensionRuntime,
  ModelRuntime,
  SessionManager,
  SettingsManager,
  type ResourceLoader,
} from "@earendil-works/pi-coding-agent";

const files = new Map([
  ["rules.md", "订单总价 = 各商品单价乘以数量后求和。"],
  ["orders.py", "def total(items): return sum(item.price for item in items)"],
  [
    "test_orders.py",
    "def test_total(): assert total([Item(price=12, quantity=3)]) == 36",
  ],
]);
const env = process.env;
export const modelName = env.ANTHROPIC_MODEL || "";
export const ready = Boolean(
  modelName && (env.ANTHROPIC_AUTH_TOKEN || env.ANTHROPIC_API_KEY),
);

export async function openPi(dir: string, id: string) {
  const agentDir = join(dir, "pi");
  const folder = join(dir, id);
  mkdirSync(agentDir, { recursive: true });
  mkdirSync(folder, { recursive: true });
  const modelsPath = join(agentDir, "models.json");
  writeFileSync(
    modelsPath,
    JSON.stringify({
      providers: {
        course: {
          baseUrl: env.ANTHROPIC_BASE_URL || "https://api.anthropic.com",
          api: "anthropic-messages",
          apiKey: env.ANTHROPIC_AUTH_TOKEN
            ? "$ANTHROPIC_AUTH_TOKEN"
            : "$ANTHROPIC_API_KEY",
          authHeader: Boolean(env.ANTHROPIC_AUTH_TOKEN),
          models: [{ id: modelName }],
        },
      },
    }),
  );
  const modelRuntime = await ModelRuntime.create({
    authPath: join(agentDir, "auth.json"),
    modelsPath,
  });
  const model = modelRuntime.getModel("course", modelName);
  if (!model) throw Error("model unavailable");
  const resourceLoader: ResourceLoader = {
    getExtensions: () => ({
      extensions: [],
      errors: [],
      runtime: createExtensionRuntime(),
    }),
    getSkills: () => ({ skills: [], diagnostics: [] }),
    getPrompts: () => ({ prompts: [], diagnostics: [] }),
    getThemes: () => ({ themes: [], diagnostics: [] }),
    getAgentsFiles: () => ({ agentsFiles: [] }),
    getSystemPrompt: () =>
      "你是编程助手。用用户的语言简洁回答。唯一工具 read_demo 可读内置 rules.md、orders.py、test_orders.py，无法访问其他文件。分析订单必须先读取相关文件。",
    getSystemPromptSource: () => undefined,
    getAppendSystemPrompt: () => [],
    getAppendSystemPromptSources: () => [],
    extendResources: () => {},
    reload: async () => {},
  };
  const { session } = await createAgentSession({
    cwd: folder,
    agentDir,
    model,
    modelRuntime,
    resourceLoader,
    thinkingLevel: "off",
    settingsManager: SettingsManager.inMemory({
      retry: { enabled: false },
      compaction: { enabled: false },
    }),
    sessionManager: SessionManager.continueRecent(folder, folder),
    tools: ["read_demo"],
    customTools: [
      {
        name: "read_demo",
        label: "读取示例",
        description: "读取内置订单文件 rules.md、orders.py 或 test_orders.py",
        parameters: Type.Object({ path: Type.String() }),
        async execute(_, args) {
          const text = files.get((args as { path: string }).path);
          if (!text) throw Error("只支持三个内置示例文件");
          return { content: [{ type: "text", text }], details: {} };
        },
      },
    ],
  });
  if (session.getActiveToolNames().join() !== "read_demo") {
    session.dispose();
    throw Error("unexpected tools");
  }
  return session;
}
