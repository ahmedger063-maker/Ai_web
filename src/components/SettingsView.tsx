"use client";

import { useState } from "react";
import type { BridgeHandle } from "@/lib/bridge";
import type { GhUser } from "@/lib/github";
import { KEYS, ls, randomToken } from "@/lib/storage";

interface Props {
  bridge: BridgeHandle;
  user: GhUser | null;
  bridgeToken: string;
  setBridgeToken: (t: string) => void;
  repo: string | null;
  setRepo: (r: string | null) => void;
  onLogout: () => void;
  theme: "light" | "dark";
  setTheme: (t: "light" | "dark") => void;
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-4 rounded-2xl border border-line bg-surface p-5">
      <h2 className="mb-3 font-semibold">{title}</h2>
      {children}
    </section>
  );
}

export default function SettingsView({ bridge, user, bridgeToken, setBridgeToken, repo, setRepo, onLogout, theme, setTheme }: Props) {
  const [repoInput, setRepoInput] = useState(repo ?? "");
  const [show, setShow] = useState(false);
  const [copied, setCopied] = useState("");

  const copy = async (key: string, v: string) => {
    try {
      await navigator.clipboard.writeText(v);
      setCopied(key);
      setTimeout(() => setCopied(""), 1500);
    } catch {}
  };

  const cmd = `BRIDGE_TOKEN=${bridgeToken} node bridge/server.mjs`;

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="mb-5 text-2xl font-bold">الإعدادات</h1>

        <Card title="حساب GitHub">
          <div className="flex items-center justify-between gap-3">
            <div dir="ltr" className="text-sm">{user ? `@${user.login}` : "—"}</div>
            <button onClick={onLogout} className="rounded-lg border border-line px-3 py-1.5 text-sm text-danger hover:bg-hover">
              مسح التوكن من الجهاز
            </button>
          </div>
          <label className="mt-4 block text-sm text-muted">مستودع Sigma AI (owner/repo) — بيتحدد تلقائي لو الموقع على GitHub Pages</label>
          <div className="mt-1 flex gap-2">
            <input
              dir="ltr"
              value={repoInput}
              onChange={(e) => setRepoInput(e.target.value)}
              placeholder="username/sigma-ai"
              className="flex-1 rounded-xl border border-line bg-bg px-3 py-2 text-sm outline-none focus:border-accent"
            />
            <button
              onClick={() => {
                const v = repoInput.trim();
                if (v) ls.set(KEYS.repo, v);
                else ls.del(KEYS.repo);
                setRepo(v || null);
              }}
              className="rounded-xl bg-accent px-4 text-sm text-white"
            >
              حفظ
            </button>
          </div>
        </Card>

        <Card title="البريدج (Bridge)">
          <div className="text-sm">
            الحالة:{" "}
            <b>
              {{ searching: "بيدور…", online: "متصل", offline: "مش شغّال", starting: "بيشتغل…", unauthorized: "توكن غير مطابق" }[bridge.phase]}
            </b>
            {bridge.conn && (
              <span className="text-muted" dir="ltr"> · {bridge.conn.kind === "local" ? "محلي" : "GitHub Actions"} · {bridge.conn.url}</span>
            )}
          </div>
          {bridge.run && (
            <a href={bridge.run.html_url} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-accent hover:underline">
              آخر تشغيل على Actions: {bridge.run.status}
              {bridge.run.conclusion ? ` (${bridge.run.conclusion})` : ""}
            </a>
          )}
          {bridge.error && <p className="mt-2 text-sm text-danger">{bridge.error}</p>}

          <label className="mt-4 block text-sm text-muted">bridge_token</label>
          <div className="mt-1 flex gap-2">
            <input
              readOnly
              dir="ltr"
              type={show ? "text" : "password"}
              value={bridgeToken}
              className="flex-1 rounded-xl border border-line bg-bg px-3 py-2 text-sm"
            />
            <button onClick={() => setShow((s) => !s)} className="rounded-xl border border-line px-3 text-sm hover:bg-hover">
              {show ? "إخفاء" : "إظهار"}
            </button>
            <button onClick={() => copy("tok", bridgeToken)} className="rounded-xl border border-line px-3 text-sm hover:bg-hover">
              {copied === "tok" ? "✓" : "نسخ"}
            </button>
            <button
              onClick={() => {
                if (confirm("توليد توكن جديد؟ لازم تعيد تشغيل البريدج بعده.")) setBridgeToken(randomToken());
              }}
              className="rounded-xl border border-line px-3 text-sm hover:bg-hover"
            >
              توليد جديد
            </button>
          </div>

          <div className="mt-5 text-sm font-medium">تشغيل بريدج محلي على جهازك</div>
          <p className="mt-1 text-xs text-muted">
            محتاج Node 20+ وOllama. الموقع بيكتشفه تلقائيًا على المنفذ 8787 (جرّب Chrome أو Edge لو الموقع على HTTPS).
          </p>
          <div className="mt-2 flex items-center gap-2">
            <code dir="ltr" className="flex-1 overflow-x-auto whitespace-nowrap rounded-lg bg-[#1e1e24] px-3 py-2 text-xs text-[#e6e6ee]">
              {show ? cmd : cmd.replace(bridgeToken, "••••••••")}
            </code>
            <button onClick={() => copy("cmd", cmd)} className="rounded-xl border border-line px-3 py-2 text-sm hover:bg-hover">
              {copied === "cmd" ? "✓" : "نسخ"}
            </button>
          </div>
        </Card>

        <Card title="المظهر">
          <div className="flex gap-2">
            {(["light", "dark"] as const).map((t) => (
              <button
                key={t}
                onClick={() => setTheme(t)}
                className={`rounded-xl border px-4 py-2 text-sm ${theme === t ? "border-accent bg-accent-soft" : "border-line hover:bg-hover"}`}
              >
                {t === "light" ? "☀️ فاتح" : "🌙 داكن"}
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
