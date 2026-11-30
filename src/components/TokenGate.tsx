"use client";

import { useState } from "react";
import { getUser } from "@/lib/github";

export default function TokenGate({ onDone }: { onDone: (token: string) => void }) {
  const [token, setToken] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");

  async function submit() {
    const t = token.trim();
    if (!t) return;
    setBusy(true);
    setErr("");
    try {
      await getUser(t);
      onDone(t);
    } catch {
      setErr("التوكن غير صالح أو منتهي. اتأكد منه وجرب تاني.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md rounded-3xl border border-line bg-surface p-8 shadow-sm">
        <div className="mx-auto mb-5 grid h-14 w-14 place-items-center rounded-2xl bg-accent text-2xl font-bold text-white">Σ</div>
        <h1 className="text-center text-2xl font-bold">Sigma AI</h1>
        <p className="mt-2 text-center text-sm text-muted">
          حاجة واحدة بس محتاجها: توكن GitHub. بيتحفظ على جهازك فقط (في المتصفح) ومبيتبعتش لأي مكان غير GitHub.
        </p>
        <input
          type="password"
          dir="ltr"
          value={token}
          onChange={(e) => setToken(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="ghp_… أو github_pat_…"
          className="mt-6 w-full rounded-xl border border-line bg-bg px-4 py-3 outline-none focus:border-accent"
          autoFocus
        />
        {err && <p className="mt-2 text-sm text-danger">{err}</p>}
        <button
          onClick={submit}
          disabled={busy || !token.trim()}
          className="mt-4 w-full rounded-xl bg-accent py-3 font-semibold text-white transition disabled:opacity-40"
        >
          {busy ? "جاري التحقق…" : "دخول"}
        </button>
        <a
          href="https://github.com/settings/tokens/new?scopes=repo,workflow&description=Sigma%20AI"
          target="_blank"
          rel="noreferrer"
          className="mt-4 block text-center text-sm text-accent hover:underline"
        >
          إنشاء توكن جديد بالصلاحيات المطلوبة (repo + workflow)
        </a>
      </div>
    </div>
  );
}
