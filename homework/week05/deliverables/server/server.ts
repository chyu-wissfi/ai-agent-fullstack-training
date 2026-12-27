import { createServer, type ServerResponse } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { resolve, join } from "node:path";
import { randomUUID } from "node:crypto";
import { begin, listener, tick, finish, type Run } from "./trace.ts";

const dir = resolve(import.meta.dirname, "../../local");
mkdirSync(dir, { recursive: true, mode: 0o700 });
process.env.PI_CODING_AGENT_DIR = join(dir, "pi");
const { openPi, ready, modelName } = await import("./pi.ts");
const db = new DatabaseSync(join(dir, "trace.sqlite"));
db.exec(`
 CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,title TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS runs(id INTEGER PRIMARY KEY,sid TEXT NOT NULL REFERENCES sessions(id),data TEXT NOT NULL);
 CREATE INDEX IF NOT EXISTS runs_session ON runs(sid,id);`);
const save = db.prepare("UPDATE runs SET data=? WHERE id=?");
const busy = new Set<string>();
const clients = new Map<string, Set<ServerResponse>>();
const port = Number(process.env.PORT || 4175);
const host = "127.0.0.1:" + port;
const url = "http://" + host;
const html = () =>
  readFileSync(new URL("../frontend/dist/index.html", import.meta.url));

function publish(sid: string, id: number, run: Run) {
  const json = JSON.stringify(run);
  save.run(json, id);
  for (const client of clients.get(sid) || [])
    client.write('data: {"id":' + id + ',"run":' + json + "}\n\n");
}
async function execute(sid: string, id: number, run: Run) {
  let session: Awaited<ReturnType<typeof openPi>> | undefined;
  let timer: NodeJS.Timeout | undefined;
  let problem = "";
  const origin = performance.now();
  const time = () => run.start + Math.round(performance.now() - origin);
  try {
    publish(sid, id, run);
    session = await openPi(dir, sid);
    const handle = listener(run, modelName);
    session.subscribe((event) => {
      handle(event, time());
      if (event.type !== "message_update") publish(sid, id, run);
    });
    timer = setInterval(() => {
      tick(run, time());
      publish(sid, id, run);
    }, 200);
    await session.prompt(run.prompt);
    if (!run.turns) problem = "未收到 Pi Turn 事件";
  } catch {
    problem = "Pi 执行失败，请检查服务端模型配置和连接。";
  } finally {
    clearInterval(timer);
    session?.dispose();
    busy.delete(sid);
    finish(run, time(), problem);
    publish(sid, id, run);
  }
}

const server = createServer(async (req, res) => {
  const send = (code: number, obj: unknown) => {
    res.writeHead(code, { "Content-Type": "application/json; charset=utf-8" });
    res.end(JSON.stringify(obj));
  };
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  const post = req.method === "POST";
  if (
    req.headers.host !== host ||
    (req.headers.origin && req.headers.origin !== url) ||
    (post && req.headers["content-type"] !== "application/json")
  )
    return send(403, {});
  if (!post && req.method !== "GET") return send(405, {});
  try {
    if (req.url === "/" && !post) {
      const body = html();
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(body);
      return;
    }
    if (req.url === "/api/sessions") {
      if (!post)
        return send(200, {
          ready,
          modelName,
          sessions: db
            .prepare("SELECT * FROM sessions ORDER BY rowid DESC")
            .all(),
        });
      const id = randomUUID();
      db.prepare("INSERT INTO sessions VALUES (?,?)").run(id, "新会话");
      return send(201, { id });
    }
    const sid = req.url?.match(/^\/api\/([a-f0-9-]+)$/)?.[1];
    if (!sid || !db.prepare("SELECT 1 FROM sessions WHERE id=?").get(sid))
      return send(404, {});
    if (!post) {
      res.writeHead(200, {
        "Content-Type": "text/event-stream",
        Connection: "keep-alive",
      });
      const history = db
        .prepare("SELECT id,data FROM runs WHERE sid=? ORDER BY id")
        .all(sid)
        .map((row) => ({ id: row.id, run: JSON.parse(String(row.data)) }));
      res.write("data: " + JSON.stringify({ history }) + "\n\n");
      const listeners = clients.get(sid) || new Set<ServerResponse>();
      clients.set(sid, listeners);
      listeners.add(res);
      const beat = setInterval(() => res.write(": ping\n\n"), 15000);
      res.on("close", () => {
        clearInterval(beat);
        listeners.delete(res);
        if (!listeners.size) clients.delete(sid);
      });
      return;
    }
    if (!ready) return send(503, {});
    let body = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      body += chunk;
      if (body.length > 65536) return send(413, {});
    }
    const prompt = JSON.parse(body)?.prompt;
    if (typeof prompt !== "string" || !prompt.trim() || prompt.length > 8000)
      return send(400, {});
    if (busy.has(sid)) return send(409, {});
    const run = begin(prompt.trim());
    db.prepare(
      "UPDATE sessions SET title=? WHERE id=? AND NOT EXISTS(SELECT 1 FROM runs WHERE sid=?)",
    ).run(run.prompt.slice(0, 30), sid, sid);
    const id = Number(
      db
        .prepare("INSERT INTO runs(sid,data) VALUES (?,?)")
        .run(sid, JSON.stringify(run)).lastInsertRowid,
    );
    busy.add(sid);
    send(202, { id });
    void execute(sid, id, run);
  } catch (err) {
    send(err instanceof SyntaxError ? 400 : 500, {});
  }
});
server.listen(port, "127.0.0.1", () => {
  for (const row of db
    .prepare(
      "SELECT id,data FROM runs WHERE json_extract(data,'$.status')='running'",
    )
    .all()) {
    const run = JSON.parse(String(row.data));
    finish(run, run.end, "服务中断，请重新发送");
    save.run(JSON.stringify(run), row.id);
  }
  console.log(
    url,
    ready ? "Pi SDK ready" : "Missing ANTHROPIC_MODEL and/or credentials",
  );
});
