"use client";

import { useMemo, useState } from "react";
import { CATEGORIES, FIT_LABEL, MODELS, fitOf, fmtSize, type Category, type ModelDef } from "@/lib/models";
import type { BridgeHandle } from "@/lib/bridge";

const ENGINE_NOTE: Record<string, string> = {
  ollama: "Ollama",
  "whisper.cpp": "whisper.cpp",
  piper: "Piper",
  diffusers: "Diffusers",
  transformers: "Transformers",
};

export default function Models({ bridge }: { bridge: BridgeHandle }) {
  const [cat, setCat] = useState<Category | "all">("all");
  const [q, setQ] = useState("");
  const [pending, setPending] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [onlyInstalled, setOnlyInstalled] = useState(false);

  const st = bridge.status;
  const online = bridge.phase === "online" && !!st;

  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return MODELS.filter(
      (m) =>
        (cat === "all" || m.category === cat) &&
        (!s || `${m.name} ${m.family} ${m.ref} ${m.desc}`.toLowerCase().includes(s)) &&
        (!onlyInstalled || st?.installed.includes(m.id)),
    );
  }, [cat, q, onlyInstalled, st]);

  async function act(path: string, m: ModelDef) {
    setErr("");
    setPending(m.id + path);
    try {
      await bridge.api(path, { model: m });
      await bridge.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "حصل خطأ");
    } finally {
      setPending(null);
    }
  }

  async function deactivate() {
    setPending("deactivate");
    try {
      await bridge.api("/models/deactivate", {});
      await bridge.refresh();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "حصل خطأ");
    } finally {
      setPending(null);
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl px-4 py-6">
        <div className="mb-1 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold">النماذج</h1>
            <p className="text-sm text-muted">
              {MODELS.length} نموذج في الكتالوج · نموذج واحد بس بيشتغل في نفس الوقت · التنزيل بيتم على جهاز البريدج مش على متصفحك.
            </p>
          </div>
          {online && st && (
            <div className="rounded-xl border border-line bg-surface px-3 py-2 text-xs text-muted">
              {st.system.cpus} أنوية · رام {st.system.memGB} GB · متاح {st.system.diskFreeGB} GB
            </div>
          )}
        </div>

        {!online && (
          <div className="my-4 rounded-xl border border-line bg-accent-soft px-4 py-3 text-sm">
            البريدج مش متصل، فمش هتقدر تنزّل أو تشغّل نماذج. شغّله من الشريط الجانبي (أو من الإعدادات للبريدج المحلي).
          </div>
        )}
        {err && <div className="my-3 rounded-xl border border-danger px-4 py-2 text-sm text-danger">{err}</div>}

        <div className="my-4 flex flex-wrap items-center gap-2">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="ابحث عن نموذج…"
            className="w-full rounded-xl border border-line bg-surface px-4 py-2 text-sm outline-none focus:border-accent sm:w-64"
          />
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" checked={onlyInstalled} onChange={(e) => setOnlyInstalled(e.target.checked)} />
            المنزّلة فقط
          </label>
        </div>
        <div className="mb-5 flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setCat(c.id)}
              className={`rounded-full border px-3 py-1 text-sm transition ${
                cat === c.id ? "border-accent bg-accent text-white" : "border-line bg-surface hover:border-accent"
              }`}
            >
              {c.icon} {c.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3 md:grid-cols-2">
          {list.map((m) => {
            const installed = !!st?.installed.includes(m.id);
            const dl = st?.downloads[m.id];
            const downloading = dl?.status === "downloading";
            const active = st?.active === m.id;
            const engineOk = st ? st.engines[m.engine] !== false && (m.engine === "ollama" ? st.engines.ollama : true) : true;
            const fit = fitOf(m);
            const busy = pending?.startsWith(m.id);
            return (
              <div
                key={m.id}
                className={`flex flex-col rounded-2xl border bg-surface p-4 ${active ? "border-accent ring-1 ring-accent" : "border-line"}`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold" dir="ltr">{m.name}</div>
                    <div className="mt-0.5 text-xs text-muted">
                      {m.family} · {m.params} · {fmtSize(m.sizeGB)} · {ENGINE_NOTE[m.engine]}
                    </div>
                  </div>
                  {active && <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-white">شغّال</span>}
                  {!active && installed && (
                    <span className="rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent">منزّل</span>
                  )}
                </div>
                <p className="mt-2 flex-1 text-sm text-muted">{m.desc}</p>
                <div
                  className={`mt-2 text-xs ${
                    fit === "light" ? "text-ok" : fit === "heavy" ? "text-muted" : "text-danger"
                  }`}
                >
                  ● {FIT_LABEL[fit]}
                </div>

                {downloading && (
                  <div className="mt-3">
                    <div className="h-2 overflow-hidden rounded-full bg-hover">
                      <div className="h-full bg-accent transition-all" style={{ width: `${Math.round((dl?.progress ?? 0) * 100)}%` }} />
                    </div>
                    <div className="mt-1 text-xs text-muted">جاري التنزيل… {Math.round((dl?.progress ?? 0) * 100)}%</div>
                  </div>
                )}
                {dl?.status === "error" && <div className="mt-2 text-xs text-danger">فشل التنزيل: {dl.error}</div>}

                <div className="mt-3 flex flex-wrap gap-2">
                  {!installed && !downloading && (
                    <button
                      disabled={!online || busy}
                      onClick={() => act("/models/download", m)}
                      className="rounded-lg bg-accent px-3 py-1.5 text-sm text-white disabled:opacity-40"
                    >
                      تنزيل
                    </button>
                  )}
                  {installed && !active && (
                    <button
                      disabled={!online || busy || !engineOk}
                      onClick={() => act("/models/activate", m)}
                      title={!engineOk ? "محرك التشغيل ده مش متاح على البريدج الحالي" : undefined}
                      className="rounded-lg bg-accent px-3 py-1.5 text-sm text-white disabled:opacity-40"
                    >
                      {busy ? "…" : st?.active ? "تشغيل (هيوقف الحالي)" : "تشغيل"}
                    </button>
                  )}
                  {active && (
                    <button
                      disabled={!online || pending === "deactivate"}
                      onClick={deactivate}
                      className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-hover"
                    >
                      إيقاف
                    </button>
                  )}
                  {installed && (
                    <button
                      disabled={!online || busy}
                      onClick={() => {
                        if (confirm(`حذف ${m.name} من البريدج؟`)) act("/models/delete", m);
                      }}
                      className="rounded-lg border border-line px-3 py-1.5 text-sm text-danger hover:bg-hover"
                    >
                      حذف
                    </button>
                  )}
                  {installed && !engineOk && (
                    <span className="self-center text-xs text-muted">محرك {ENGINE_NOTE[m.engine]} غير متاح حاليًا</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
        {list.length === 0 && <p className="py-10 text-center text-muted">مفيش نتائج.</p>}
      </div>
    </div>
  );
}
