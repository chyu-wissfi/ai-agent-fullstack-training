<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, nextTick } from "vue";
import {
  Activity,
  Plus,
  Send,
  MessagesSquare,
  History,
  Radio,
  Download,
} from "lucide-vue-next";
import Trace from "./Trace.vue";
type Session = { id: string; title: string };
type Entry = {
  id: number;
  run: {
    prompt: string;
    answer: string;
    status: string;
    notice: string;
    start: number;
    end: number;
    turns: number;
  };
};
const online = location.protocol !== "file:" && !import.meta.env.DEV;
const offline = ref(!online);
const sessions = ref<Session[]>([]),
  runs = ref<Entry[]>([]);
const sid = ref(""),
  chosen = ref(0),
  draft = ref(""),
  problem = ref(""),
  model = ref("");
const ready = ref(false),
  connected = ref(false),
  posting = ref(false);
const feed = ref<HTMLElement>();
const current = computed(
  () => runs.value.find((r) => r.id === chosen.value) || runs.value.at(-1),
);
const busy = computed(
  () => posting.value || runs.value.at(-1)?.run.status === "running",
);
const total = computed(() =>
  runs.value.reduce((sum, { run }) => sum + run.end - run.start, 0),
);
function parts(message: string) {
  return message.split(/```[^\n`]*\n([\s\S]*?)```/g);
}
const samples = [
  "用一个例子解释 Session、Run 和 Turn 的区别。",
  "读取 rules.md 和 orders.py，检查订单总价是否算对了。",
  "查看 test_orders.py，解释这个测试为什么会失败。",
];
let stream: EventSource | undefined;
async function request(path: string, data?: object) {
  const result = await fetch(
    "/api/" + path,
    data
      ? {
          method: "POST",
          body: JSON.stringify(data),
          headers: { "Content-Type": "application/json" },
        }
      : {},
  );
  if (!result.ok)
    throw Error(
      result.status === 409
        ? "当前 Session 正在执行，请稍后再试。"
        : "请求失败，请检查本地 Pi 服务。",
    );
  return result.json();
}
async function list() {
  const info = await request("sessions");
  sessions.value = info.sessions;
  ready.value = info.ready;
  model.value = info.modelName;
}
function select(id: string) {
  stream?.close();
  sid.value = id;
  localStorage.setItem("piSession", id);
  chosen.value = 0;
  runs.value = [];
  draft.value = "";
  problem.value = "";
  connected.value = false;
  const source = (stream = new EventSource("/api/" + id));
  source.onerror = () => {
    if (source === stream) connected.value = false;
  };
  source.onmessage = async (event) => {
    if (source !== stream) return;
    const data = JSON.parse(event.data);
    const el = feed.value;
    const follow = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (data.history) runs.value = data.history;
    else if (runs.value.at(-1)?.id === data.id)
      runs.value[runs.value.length - 1] = data;
    else runs.value.push(data);
    connected.value = true;
    await nextTick();
    if (feed.value && (follow || data.history))
      feed.value.scrollTop = feed.value.scrollHeight;
  };
}
async function create() {
  try {
    const { id } = await request("sessions", {});
    await list();
    select(id);
  } catch {
    problem.value = "无法创建 Session，请检查本地服务。";
  }
}
onMounted(async () => {
  if (!online) return;
  try {
    await list();
    const saved = sessions.value.find(
      (s) => s.id === localStorage.getItem("piSession"),
    );
    if (!sessions.value.length) await create();
    else select(saved?.id || sessions.value[0].id);
  } catch {
    problem.value = "连接失败，请启动本地 Pi 服务后刷新。";
  }
});
onUnmounted(() => stream?.close());
async function send() {
  if (!draft.value.trim() || !ready.value || busy.value || !connected.value)
    return;
  posting.value = true;
  problem.value = "";
  chosen.value = 0;
  try {
    await request(sid.value, { prompt: draft.value });

    draft.value = "";
    await list();
  } catch (e) {
    problem.value = (e as Error).message;
  } finally {
    posting.value = false;
  }
}
function download() {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(current.value?.run, null, 2)], {
      type: "application/json",
    }),
  );
  a.download = "run-" + current.value?.id + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
</script>
<template>
  <template v-if="offline">
    <button v-if="online" class="back primary" @click="offline = false">
      返回实时对话
    </button>
    <Trace />
  </template>
  <template v-else>
    <header>
      <nav>
        <b class="brand"><Activity />Trace</b
        ><span class="sub">Pi Agent · 对话与轨迹</span>
        <div class="spacer"></div>
        <span class="connection" :class="{ ok: connected && ready }"
          ><Radio />{{ !connected ? "连接中" : ready ? model : "待配置" }}</span
        >
        <button @click="offline = true"><History />离线查看</button>
      </nav>
    </header>
    <main class="workspace">
      <div class="sessionbar">
        <label
          >Session · 会话
          <select
            aria-label="Session"
            :value="sid"
            :disabled="posting"
            @change="select(($event.target as HTMLSelectElement).value)"
          >
            <option v-for="(s, i) in sessions" :key="s.id" :value="s.id">
              #{{ sessions.length - i }} · {{ s.title }}
            </option>
          </select></label
        >
        <button :disabled="posting" @click="create">
          <Plus />新建 Session
        </button>
        <div class="spacer"></div>
        <span
          >{{ runs.length }} Run · 累计运行
          {{ (total / 1000).toFixed(3) }} s</span
        >
      </div>
      <p v-if="problem" role="alert">{{ problem }}</p>
      <p v-if="connected && !ready" role="alert">
        请在服务端配置 ANTHROPIC_MODEL 和 ANTHROPIC_API_KEY 或
        ANTHROPIC_AUTH_TOKEN，再重启服务。
      </p>
      <div class="livegrid">
        <section class="chat">
          <h2><MessagesSquare />对话<small>每次发送启动一个 Run</small></h2>
          <div ref="feed" class="feed">
            <div v-if="!runs.length" class="welcome" role="group" aria-label="示例提问">
              <button v-for="sample in samples" :key="sample" @click="draft = sample">
                {{ sample }}
              </button>
            </div>
            <article v-for="({ run, id }, i) in runs" :key="id">
              <button
                class="runlink"
                :class="{ viewing: current?.id === id }"
                @click="chosen = id"
              >
                Run {{ i + 1 }} · {{ run.turns }} Turn ·
                {{
                  run.status === "running"
                    ? "执行中"
                    : run.status === "failed"
                      ? "失败"
                      : "查看轨迹"
                }}
                →
              </button>
              <p class="question">{{ run.prompt }}</p>
              <b class="agent"><Activity /> Pi</b>
              <p class="reply">
                <template
                  v-for="(part, j) in parts(
                    run.notice ||
                      run.answer ||
                      (run.status === 'running' ? '正在执行…' : '无文本回复'),
                  )"
                  :key="j"
                  ><code v-if="j % 2">{{ part.trim() }}</code
                  ><template v-else>{{ part }}</template></template
                >
              </p>
            </article>
          </div>
          <form @submit.prevent="send">
            <textarea
              v-model="draft"
              aria-label="消息"
              maxlength="8000"
              rows="3"
              placeholder="输入消息，Enter 发送"
              @keydown.enter.exact="
                !$event.isComposing && ($event.preventDefault(), send())
              "
            ></textarea>
            <button
              class="primary"
              :disabled="busy || !connected || !ready || !draft.trim()"
            >
              <Send />{{ busy ? "执行中" : "发送" }}
            </button>
          </form>
        </section>
        <div class="livepanel">
          <div class="runbar">
            <b>执行轨迹</b
            ><span>Run · 一次执行　/　Turn · 一次模型决策及工具调用</span>
            <button v-if="current?.run.status === 'done'" @click="download">
              <Download />导出
            </button>
          </div>
          <Trace
            v-if="current"
            :key="current.id"
            :live="current.run"
            :number="runs.indexOf(current) + 1"
          />
          <section v-else class="waiting">
            <Activity />发送消息后，这里将实时展示模型与工具调用。<button
              @click="offline = true"
            >
              查看离线示例 →
            </button>
          </section>
        </div>
      </div>
    </main>
  </template>
</template>
