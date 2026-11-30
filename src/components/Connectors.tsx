"use client";

import { useEffect, useState } from "react";
import {
  backupChats,
  listContents,
  listRepos,
  readRepoFile,
  restoreChats,
  type ContentItem,
  type GhUser,
  type RepoItem,
} from "@/lib/github";
import { uid } from "@/lib/storage";
import { kindOf } from "@/lib/files";
import type { Attachment, Conversation } from "@/lib/types";

interface Props {
  ghToken: string;
  user: GhUser | null;
  repo: string | null;
  onAttach: (a: Attachment) => void;
  conversations: Conversation[];
  onRestore: (c: Conversation[]) => void;
}

const COMING = [
  { id: "gdrive", name: "Google Drive", icon: "🗂️", desc: "تصفح ملفاتك وإرفاقها في المحادثة. محتاج OAuth Client ID." },
  { id: "gmail", name: "Gmail", icon: "✉️", desc: "قراءة وتلخيص الرسائل." },
  { id: "notion", name: "Notion", icon: "📓", desc: "الوصول لصفحاتك وقواعد بياناتك." },
  { id: "dropbox", name: "Dropbox", icon: "📦", desc: "رفع وتنزيل الملفات." },
  { id: "onedrive", name: "OneDrive", icon: "☁️", desc: "ملفات Microsoft." },
  { id: "mcp", name: "موصّل مخصص (MCP / API)", icon: "🔌", desc: "اربط أي خدمة بنفسك مستقبلًا." },
];

export default function Connectors({ ghToken, user, repo, onAttach, conversations, onRestore }: Props) {
  const [repos, setRepos] = useState<RepoItem[] | null>(null);
  const [cur, setCur] = useState<string | null>(null);
  const [path, setPath] = useState("");
  const [items, setItems] = useState<ContentItem[]>([]);
  const [msg, setMsg] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    listRepos(ghToken)
      .then(setRepos)
      .catch(() => setRepos([]));
  }, [ghToken]);

  async function open(r: string, p: string) {
    setLoading(true);
    setMsg("");
    try {
      setItems(await listContents(ghToken, r, p));
      setCur(r);
      setPath(p);
    } catch (e) {
      setMsg(e instanceof Error ? e.message : "تعذر فتح المسار");
    } finally {
      setLoading(false);
    }
  }

  async function attach(it: ContentItem) {
    if (!cur) return;
    if (it.size > 1_000_000) {
      setMsg("الملف كبير (أكتر من 1MB).");
      return;
    }
    try {
      const text = await readRepoFile(ghToken, cur, it.path);
      onAttach({
        id: uid(),
        name: it.name,
        mime: "text/plain",
        size: it.size,
        kind: kindOf(it.name, "text/plain"),
        text,
        url: `data:text/plain;charset=utf-8,${encodeURIComponent(text)}`,
      });
      setMsg(`تم إرفاق ${it.name} بالمحادثة ✓`);
    } catch {
      setMsg("الملف ده مش نصي أو مش قادر أقراه.");
    }
  }

  async function backup() {
    if (!repo) return setMsg("حدد مستودع Sigma AI من الإعدادات الأول.");
    setMsg("جاري النسخ الاحتياطي…");
    const light = conversations.map((c) => ({
      ...c,
      messages: c.messages.map((m) => ({
        ...m,
        attachments: m.attachments?.map((a) => ({ ...a, url: undefined })),
      })),
    }));
    try {
      await backupChats(ghToken, repo, JSON.stringify(light));
      setMsg("تم حفظ المحادثات على فرع sigma-data ✓ (النصوص بدون محتوى المرفقات)");
    } catch (e) {
      setMsg(`فشل النسخ: ${e instanceof Error ? e.message : ""}`);
    }
  }

  async function restore() {
    if (!repo) return setMsg("حدد مستودع Sigma AI من الإعدادات الأول.");
    try {
      const data = JSON.parse(await restoreChats(ghToken, repo)) as Conversation[];
      onRestore(data);
      setMsg(`تم استرجاع ${data.length} محادثة ✓`);
    } catch {
      setMsg("مفيش نسخة احتياطية لسه أو حصل خطأ في القراءة.");
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-4xl px-4 py-6">
        <h1 className="text-2xl font-bold">الموصّلات</h1>
        <p className="mb-5 text-sm text-muted">اربط Sigma AI بخدماتك. GitHub شغّال دلوقتي، والباقي جاهز للإضافة.</p>
        {msg && <div className="mb-4 rounded-xl border border-line bg-accent-soft px-4 py-2 text-sm">{msg}</div>}

        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {user && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={user.avatar_url} alt="" className="h-10 w-10 rounded-full" />
              )}
              <div>
                <div className="font-semibold">GitHub <span className="text-xs text-ok">● متصل</span></div>
                <div className="text-xs text-muted" dir="ltr">
                  {user?.login} {repo ? `· ${repo}` : ""}
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button onClick={backup} className="rounded-lg bg-accent px-3 py-1.5 text-sm text-white">نسخ المحادثات احتياطيًا</button>
              <button onClick={restore} className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-hover">استرجاع</button>
            </div>
          </div>

          <div className="mt-5">
            <div className="mb-2 text-sm font-medium">
              تصفح المستودعات وارفق ملفات للمحادثة
              {cur && (
                <button onClick={() => { setCur(null); setPath(""); }} className="ms-3 text-xs text-accent hover:underline">
                  ← المستودعات
                </button>
              )}
            </div>
            {loading && <div className="text-sm text-muted">جاري التحميل…</div>}
            {!cur ? (
              <div className="grid max-h-80 gap-1 overflow-y-auto sm:grid-cols-2">
                {repos === null && <div className="text-sm text-muted">جاري التحميل…</div>}
                {repos?.map((r) => (
                  <button
                    key={r.full_name}
                    onClick={() => open(r.full_name, "")}
                    className="rounded-lg border border-line px-3 py-2 text-start text-sm hover:border-accent"
                  >
                    <div dir="ltr" className="truncate font-medium">{r.full_name}</div>
                    <div className="truncate text-xs text-muted">{r.private ? "🔒 خاص" : "عام"} · {r.description ?? "—"}</div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="max-h-80 overflow-y-auto rounded-xl border border-line">
                <div dir="ltr" className="flex items-center gap-2 border-b border-line px-3 py-2 text-xs text-muted">
                  <span>{cur}/{path}</span>
                  {path && (
                    <button className="text-accent" onClick={() => open(cur, path.split("/").slice(0, -1).join("/"))}>
                      ..
                    </button>
                  )}
                </div>
                {items.map((it) => (
                  <div key={it.path} dir="ltr" className="flex items-center justify-between px-3 py-1.5 text-sm hover:bg-hover">
                    <button
                      className="truncate text-left"
                      onClick={() => (it.type === "dir" ? open(cur, it.path) : attach(it))}
                    >
                      {it.type === "dir" ? "📁" : "📄"} {it.name}
                    </button>
                    {it.type === "file" && (
                      <button onClick={() => attach(it)} className="text-xs text-accent hover:underline">إرفاق</button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        <h2 className="mb-3 mt-8 font-semibold">قريبًا</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {COMING.map((c) => (
            <div key={c.id} className="rounded-2xl border border-dashed border-line bg-surface p-4 opacity-80">
              <div className="flex items-center justify-between">
                <div className="font-semibold">{c.icon} {c.name}</div>
                <span className="rounded-full bg-hover px-2 py-0.5 text-xs text-muted">قريبًا</span>
              </div>
              <p className="mt-1 text-sm text-muted">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
