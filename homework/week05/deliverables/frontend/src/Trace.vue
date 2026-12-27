<script setup>
import { ref, computed } from "vue";
import {
  Activity,
  Upload,
  Timer,
  Layers,
  BrainCircuit,
  Wrench,
  Search,
  CheckCircle2,
  MessageSquare,
  ChartNoAxesGantt,
  ListTree,
  RotateCcw,
  XCircle,
} from "lucide-vue-next";
import example from "../../../examples/trace.json";

const props = defineProps({ live: Object, number: Number });
const offline = ref(example);
const run = computed(() => props.live || offline.value);
const file = ref(""),
  error = ref(""),
  query = ref(""),
  raw = ref(false);
const index = ref(-1);
const selected = computed(() => run.value.calls.at(index.value));
const length = computed(() => run.value.end - run.value.start);
const seconds = (ms) => (ms / 1000).toFixed(3) + " s";
const duration = (ms) => (ms < 1000 ? ms + " ms" : seconds(ms));
const clock = (ms) => new Date(ms + 28800000).toISOString().slice(11, 23);
const pretty = (obj) =>
  typeof obj === "string" ? obj : JSON.stringify(obj, null, 2);
const summary = (c) =>
  c.kind === "model"
    ? c.output
    : c.input?.path || c.input?.command || pretty(c.input);
const stats = computed(() => [
  [Timer, "总运行时长", duration(length.value)],
  [Layers, "Turn · 执行轮次", run.value.turns],
  [
    BrainCircuit,
    "模型调用",
    run.value.calls.filter((c) => c.kind === "model").length,
  ],
  [Wrench, "工具调用", run.value.calls.filter((c) => c.kind === "tool").length],
]);
const filtered = computed(() =>
  run.value.calls.filter((c) =>
    [c.name, pretty(c.input), c.output]
      .join(" ")
      .toLowerCase()
      .includes(query.value.trim().toLowerCase()),
  ),
);
const groups = computed(() => Map.groupBy(filtered.value, (c) => c.turn));
const lanes = computed(() => {
  const rows = [];
  for (const kind of ["model", "tool"]) {
    const tracks = [];
    for (const c of run.value.calls.filter((c) => c.kind === kind)) {
      let row = tracks.find((r) => r.at(-1).end <= c.start);
      if (!row) {
        row = [];
        tracks.push(row);
      }
      row.push(c);
    }
    tracks.forEach((calls, i) =>
      rows.push({
        title:
          (kind === "model" ? "模型" : "工具") +
          (tracks.length > 1 ? " " + (i + 1) : ""),
        calls,
      }),
    );
  }
  return rows;
});
function bar(c) {
  const unit = 100 / (length.value || 1);
  return {
    left: "min(calc(100% - 6px), " + (c.start - run.value.start) * unit + "%)",
    width: (c.end - c.start) * unit + "%",
  };
}
function choose(c) {
  index.value = run.value.calls.indexOf(c);
  raw.value = false;
}
function load(data, name = "") {
  const validTime = (t) => Number.isSafeInteger(t) && t >= 0 && t < 8e15;
  if (
    !validTime(data.start) ||
    !validTime(data.end) ||
    data.start > data.end ||
    !Number.isSafeInteger(data.turns) ||
    data.turns < 1 ||
    typeof data.prompt !== "string" ||
    !Array.isArray(data.calls) ||
    !data.calls.length ||
    !data.calls.every(
      (c, i, a) =>
        ["model", "tool"].includes(c.kind) &&
        typeof c.name === "string" &&
        typeof c.output === "string" &&
        "input" in c &&
        typeof c.error === "boolean" &&
        Number.isInteger(c.turn) &&
        c.turn >= 1 &&
        c.turn <= data.turns &&
        validTime(c.start) &&
        validTime(c.end) &&
        c.start >= (a[i - 1]?.start ?? data.start) &&
        c.end >= c.start &&
        c.end <= data.end &&
        (c.messageStart === undefined ||
          (validTime(c.messageStart) &&
            c.messageStart >= c.start &&
            c.messageStart <= c.end)),
    ) ||
    new Set(data.calls.map((c) => c.turn)).size !== data.turns
  )
    throw Error();
  offline.value = data;
  index.value = -1;
  file.value = name;
  query.value = error.value = "";
}
async function upload(e) {
  const f = e.target.files[0];
  if (!f) return;
  try {
    load(JSON.parse(await f.text()), f.name);
  } catch {
    error.value = "导入失败，请检查 trace.json 的字段、轮次和时间范围。";
  }
  e.target.value = "";
}
</script>

<template>
  <header v-if="!live">
    <nav>
      <b class="brand"><Activity />Trace</b
      ><span class="sub">Agent 对话轨迹</span>
      <div class="spacer"></div>
      <button v-if="file" @click="load(example)"><RotateCcw />恢复示例</button>
      <button class="primary" @click="$refs.picker.click()">
        <Upload />导入 JSON
      </button>
      <input ref="picker" hidden type="file" accept=".json" @change="upload" />
    </nav>
  </header>
  <main :class="{ embedded: live }">
    <div v-if="error" role="alert">{{ error }}</div>
    <div class="intro">
      <h1>Run {{ number || 1 }}</h1>
      <span class="badge">{{
        live
          ? { running: "执行中", done: "已完成", failed: "失败" }[live.status]
          : file || "Pi 示例"
      }}</span>
      <small
        >{{ new Date(run.start + 28800000).toISOString().slice(0, 10) }} ·
        {{ clock(run.start) }} UTC+8</small
      >
    </div>
    <p v-if="live?.notice" role="alert">{{ live.notice }}</p>
    <p class="prompt"><MessageSquare />{{ run.prompt }}</p>
    <section class="stats">
      <div v-for="[icon, label, value] in stats" :key="label">
        <component :is="icon" />
        <div>
          {{ label }}<strong>{{ value }}</strong>
        </div>
      </div>
    </section>
    <section class="chart">
      <h2><ChartNoAxesGantt />执行时间轴 <small>点击色块查看详情</small></h2>
      <div class="axis">
        <span v-for="i in 6" :key="i"
          >{{ +((length * (i - 1)) / 5000).toFixed(3) }}s</span
        >
      </div>
      <div class="lane">
        <label>输入</label>
        <div><i title="用户输入"></i></div>
      </div>
      <div class="lane" v-for="row in lanes" :key="row.title">
        <label>{{ row.title }}</label>
        <div>
          <button
            v-for="c in row.calls"
            :key="run.calls.indexOf(c)"
            :class="[c.kind, { active: c === selected, failed: c.error }]"
            :title="
              c.name +
              ' · ' +
              clock(c.start) +
              ' · ' +
              duration(c.end - c.start)
            "
            :style="bar(c)"
            @click="
              query = '';
              choose(c);
            "
          >
            {{
              c.end - c.start > length * 0.16 ? duration(c.end - c.start) : ""
            }}
          </button>
        </div>
      </div>
    </section>
    <div class="split">
      <section class="list">
        <h2>
          <ListTree />调用记录 <em>{{ filtered.length }}</em><label
            class="search"
            ><Search /><input v-model="query" placeholder="搜索名称或内容"
          /></label>
        </h2>
        <p v-if="!filtered.length" class="empty">没有匹配的调用</p>
        <template v-for="[turn, calls] in groups" :key="turn">
          <div class="group">Turn {{ turn }}</div>
          <button
            v-for="c in calls"
            :key="run.calls.indexOf(c)"
            class="item"
            :class="{ chosen: c === selected }"
            @click="choose(c)"
          >
            <component
              :is="c.kind === 'model' ? BrainCircuit : Wrench"
              :class="c.kind"
            />
            <b>{{ c.name }}</b><span>{{ summary(c) }}</span
            ><XCircle v-if="c.error" class="bad" />
            <time>{{ clock(c.start) }}</time><code>{{
              duration(c.end - c.start)
            }}</code>
          </button>
        </template>
      </section>
      <section class="detail" v-if="selected">
        <h2>
          <component
            :is="selected.kind === 'model' ? BrainCircuit : Wrench"
            :class="selected.kind"
          />{{ selected.name }}
          <small :class="selected.error ? 'bad' : 'ok'"
            ><component :is="selected.error ? XCircle : CheckCircle2" />{{
              selected.pending ? "执行中" : selected.error ? "失败" : "已完成"
            }}</small
          >
        </h2>
        <div class="tabs">
          <button :class="{ on: !raw }" @click="raw = false">调用详情</button
          ><button :class="{ on: raw }" @click="raw = true">JSON</button>
        </div>
        <pre v-if="raw">{{ pretty(selected) }}</pre>
        <template v-else>
          <dl>
            <div>
              所属 Turn
              <dd>Turn {{ selected.turn }}</dd>
            </div>
            <div>
              开始时间
              <dd>{{ clock(selected.start) }}</dd>
            </div>
            <div>
              持续时长
              <dd>{{ duration(selected.end - selected.start) }}</dd>
            </div>
          </dl>
          <p v-if="selected.messageStart != null" class="note">
            含轮内等待 · 助手消息开始于 {{ clock(selected.messageStart) }}
          </p>
          <h3>{{ selected.kind === "model" ? "本轮输入摘要" : "调用参数" }}</h3>
          <pre>{{ pretty(selected.input) }}</pre>
          <h3>输出</h3>
          <pre>{{ selected.output || "无文本输出" }}</pre>
        </template>
      </section>
    </div>
  </main>
</template>
