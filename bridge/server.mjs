#!/usr/bin/env node
// Sigma Bridge — سيرفر صغير بيربط موقع Sigma AI بالنماذج اللي على الجهاز (Ollama + Hugging Face).
// التشغيل:  BRIDGE_TOKEN=xxxx node bridge/server.mjs
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn, execFileSync } from "node:child_process";

const VERSION = "0.1.0";
const PORT = Number(process.env.PORT || 8787);
const TOKEN = process.env.BRIDGE_TOKEN || "";
const MODE = process.env.BRIDGE_MODE || "local";
const DATA = process.env.SIGMA_DATA || path.join(os.homedir(), ".sigma");
const OLLAMA = process.env.OLLAMA_HOST?.startsWith("http")
  ? process.env.OLLAMA_HOST
  : `http://${process.env.OLLAMA_HOST || "127.0.0.1:11434"}`;
const STATE_FILE = path.join(DATA, "state.json");
const MODELS_DIR = path.join(DATA, "models");
const OUTPUTS_DIR = path.join(DATA, "outputs");
const STARTED = Date.now();

if (!TOKEN) {
  console.error("❌ لازم تحدد BRIDGE_TOKEN (متغير بيئة).");
  process.exit(1);
}
for (const d of [DATA, MODELS_DIR, OUTPUTS_DIR]) fs.mkdirSync(d, { recursive: true });

// ───── الحالة (بتتحفظ على القرص وبتترجع من الكاش) ─────
let state = { installed: {}, active: null };
try {
  state = { ...state, ...JSON.parse(fs.readFileSync(STATE_FILE, "utf8")) };
} catch {}
const saveState = () => fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
const downloads = {}; // id -> {status, progress, error}

// ───── أدوات ─────
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "authorization,content-type",
  "Access-Control-Allow-Private-Network": "true",
  "Access-Control-Max-Age": "600",
};
const json = (res, code, obj) => {
  res.writeHead(code, { ...cors, "Content-Type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(obj));
};
const safeEq = (a, b) => {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
function authed(req, url) {
  const h = req.headers.authorization || "";
  const t = h.startsWith("Bearer ") ? h.slice(7) : url.searchParams.get("token") || "";
  return t && safeEq(t, TOKEN);
}
async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const c of req) {
    size += c.length;
    if (size > 300 * 1024 * 1024) throw new Error("الطلب كبير جدًا");
    chunks.push(c);
  }
  const s = Buffer.concat(chunks).toString("utf8");
  return s ? JSON.parse(s) : {};
}
function dirSize(p) {
  let total = 0;
  try {
    for (const e of fs.readdirSync(p, { withFileTypes: true })) {
      const f = path.join(p, e.name);
      total += e.isDirectory() ? dirSize(f) : fs.statSync(f).size;
    }
  } catch {}
  return total;
}
function diskFreeGB() {
  try {
    const out = execFileSync("df", ["-Pk", DATA]).toString().trim().split("\n").pop().split(/\s+/);
    return Math.round((Number(out[3]) * 1024) / 1e9);
  } catch {
    return 0;
  }
}
const ollama = (p, body, signal) =>
  fetch(OLLAMA + p, {
    method: body ? "POST" : "GET",
    headers: { "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  });
async function ollamaUp() {
  try {
    return (await ollama("/api/version")).ok;
  } catch {
    return false;
  }
}
const modelDir = (m) => path.join(MODELS_DIR, m.id.replace(/[^\w.-]/g, "_"));
const mimeOf = (f) =>
  ({ ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif",
     ".mp4": "video/mp4", ".webm": "video/webm", ".wav": "audio/wav", ".mp3": "audio/mpeg", ".ogg": "audio/ogg",
     ".json": "application/json", ".txt": "text/plain", ".md": "text/markdown", ".zip": "application/zip" })[path.extname(f).toLowerCase()] ||
  "application/octet-stream";

// ───── التنزيل ─────
async function downloadOllama(m) {
  const d = (downloads[m.id] = { status: "downloading", progress: 0 });
  try {
    const res = await ollama("/api/pull", { name: m.ref, stream: true });
    if (!res.ok || !res.body) throw new Error(`Ollama: ${await res.text()}`);
    const reader = res.body.getReader();
    const dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        const j = JSON.parse(line);
        if (j.error) throw new Error(j.error);
        if (j.total && j.completed != null) d.progress = Math.min(0.99, j.completed / j.total);
      }
    }
    state.installed[m.id] = m;
    saveState();
    d.status = "done";
    d.progress = 1;
  } catch (e) {
    d.status = "error";
    d.error = e.message;
  }
}

function downloadHF(m) {
  const dir = modelDir(m);
  fs.mkdirSync(dir, { recursive: true });
  const d = (downloads[m.id] = { status: "downloading", progress: 0 });
  const args = ["download", m.hf.repo, "--local-dir", dir];
  if (m.hf.include) args.push("--include", m.hf.include);
  const total = Math.max(m.sizeGB, 0.01) * 1e9;
  const timer = setInterval(() => (d.progress = Math.min(0.98, dirSize(dir) / total)), 1500);
  const run = (bin, fallback) => {
    const p = spawn(bin, args, { env: process.env });
    let err = "";
    p.stderr.on("data", (c) => (err = (err + c).slice(-600)));
    p.on("error", () => (fallback ? run(fallback) : fail("hf CLI غير مثبّت. نفّذ: pip install -U huggingface_hub[cli]")));
    p.on("close", (code) => {
      if (code === null) return;
      if (code === 0) {
        clearInterval(timer);
        state.installed[m.id] = m;
        saveState();
        d.status = "done";
        d.progress = 1;
      } else if (!fallback) fail(err || `exit ${code}`);
    });
  };
  const fail = (msg) => {
    clearInterval(timer);
    d.status = "error";
    d.error = msg;
  };
  run("hf", "huggingface-cli");
}

async function unload(m) {
  if (m?.engine === "ollama") await ollama("/api/generate", { model: m.ref, keep_alive: 0 }).catch(() => {});
}

// ───── الراوتر ─────
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (req.method === "OPTIONS") {
    res.writeHead(204, cors);
    return res.end();
  }
  try {
    if (url.pathname === "/discover")
      return json(res, 200, { app: "sigma-bridge", version: VERSION, mode: MODE, needsToken: true });
    if (url.pathname === "/health") return json(res, 200, { ok: true });
    if (!authed(req, url)) return json(res, 401, { error: "غير مصرح: bridge_token غلط" });

    if (url.pathname === "/status") {
      const ol = await ollamaUp();
      return json(res, 200, {
        mode: MODE,
        version: VERSION,
        active: state.active,
        installed: Object.keys(state.installed),
        downloads,
        engines: { ollama: ol, "whisper.cpp": false, piper: false, diffusers: false, transformers: false },
        system: { cpus: os.cpus().length, memGB: Math.round(os.totalmem() / 1e9), diskFreeGB: diskFreeGB() },
        uptimeSec: Math.round((Date.now() - STARTED) / 1000),
      });
    }

    if (url.pathname === "/models/download" && req.method === "POST") {
      const { model: m } = await readJson(req);
      if (!m?.id) return json(res, 400, { error: "model مطلوب" });
      if (downloads[m.id]?.status === "downloading") return json(res, 200, { ok: true });
      if (m.engine === "ollama") {
        if (!(await ollamaUp())) return json(res, 503, { error: "Ollama مش شغّال على جهاز البريدج." });
        downloadOllama(m);
      } else downloadHF(m);
      return json(res, 200, { ok: true });
    }

    if (url.pathname === "/models/activate" && req.method === "POST") {
      const { model: m } = await readJson(req);
      const inst = state.installed[m?.id];
      if (!inst) return json(res, 400, { error: "النموذج مش منزّل" });
      if (state.active && state.active !== inst.id) await unload(state.installed[state.active]);
      state.active = inst.id;
      saveState();
      if (inst.engine === "ollama") ollama("/api/generate", { model: inst.ref, keep_alive: "2h" }).catch(() => {});
      return json(res, 200, { ok: true });
    }

    if (url.pathname === "/models/deactivate" && req.method === "POST") {
      await unload(state.installed[state.active]);
      state.active = null;
      saveState();
      return json(res, 200, { ok: true });
    }

    if (url.pathname === "/models/delete" && req.method === "POST") {
      const { model: m } = await readJson(req);
      const inst = state.installed[m?.id];
      if (!inst) return json(res, 200, { ok: true });
      if (state.active === inst.id) {
        await unload(inst);
        state.active = null;
      }
      if (inst.engine === "ollama") await ollama("/api/delete", { model: inst.ref }).catch(() => {});
      else fs.rmSync(modelDir(inst), { recursive: true, force: true });
      delete state.installed[inst.id];
      delete downloads[inst.id];
      saveState();
      return json(res, 200, { ok: true });
    }

    if (url.pathname === "/chat" && req.method === "POST") {
      const { messages } = await readJson(req);
      const inst = state.installed[state.active];
      if (!inst) return json(res, 400, { error: "مفيش نموذج شغّال. شغّل نموذج من قائمة النماذج." });
      if (inst.engine !== "ollama")
        return json(res, 501, {
          error: `نموذج ${inst.name} من نوع ${inst.category} ومحرك ${inst.engine} لسه محتاج محوّل (adapter). متاح حاليًا: نماذج Ollama (محادثة/برمجة/رؤية).`,
        });
      const ctl = new AbortController();
      res.on("close", () => ctl.abort());
      const up = await ollama("/api/chat", { model: inst.ref, messages, stream: true }, ctl.signal);
      if (!up.ok || !up.body) return json(res, 502, { error: `Ollama: ${await up.text()}` });
      res.writeHead(200, { ...cors, "Content-Type": "application/x-ndjson", "Cache-Control": "no-cache" });
      const reader = up.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf("\n")) >= 0) {
            const line = buf.slice(0, i).trim();
            buf = buf.slice(i + 1);
            if (!line) continue;
            const j = JSON.parse(line);
            if (j.error) res.write(JSON.stringify({ error: j.error }) + "\n");
            if (j.message?.content) res.write(JSON.stringify({ delta: j.message.content }) + "\n");
            if (j.message?.thinking) res.write(JSON.stringify({ thinking: j.message.thinking }) + "\n");
            if (j.done) res.write(JSON.stringify({ done: true }) + "\n");
          }
        }
      } catch {}
      return res.end();
    }

    if (url.pathname === "/outputs") {
      const files = fs.readdirSync(OUTPUTS_DIR).map((name) => ({ name, size: fs.statSync(path.join(OUTPUTS_DIR, name)).size }));
      return json(res, 200, { files });
    }
    if (url.pathname.startsWith("/outputs/")) {
      const name = path.basename(decodeURIComponent(url.pathname.slice(9)));
      const f = path.join(OUTPUTS_DIR, name);
      if (!fs.existsSync(f)) return json(res, 404, { error: "الملف مش موجود" });
      res.writeHead(200, { ...cors, "Content-Type": mimeOf(f), "Content-Length": fs.statSync(f).size });
      return fs.createReadStream(f).pipe(res);
    }

    if (url.pathname === "/admin/shutdown") {
      fs.writeFileSync("/tmp/sigma_user_stop", "1");
      json(res, 200, { ok: true });
      setTimeout(() => process.exit(0), 500);
      return;
    }

    return json(res, 404, { error: "مسار غير موجود" });
  } catch (e) {
    if (!res.headersSent) return json(res, 500, { error: e.message });
    res.end();
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`✅ Sigma Bridge ${VERSION} (${MODE}) شغّال على http://127.0.0.1:${PORT}`);
  console.log(`   البيانات: ${DATA}`);
});
process.on("SIGTERM", () => process.exit(0));
