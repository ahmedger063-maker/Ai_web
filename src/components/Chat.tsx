"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Markdown from "./Markdown";
import type { Attachment, Conversation, Message } from "@/lib/types";
import type { BridgeHandle } from "@/lib/bridge";
import type { ModelDef } from "@/lib/models";
import { blobToAttachment, fileToAttachment, fmtBytes } from "@/lib/files";
import { uid } from "@/lib/storage";

interface Props {
  conversation: Conversation;
  onUpdate: (fn: (c: Conversation) => Conversation) => void;
  bridge: BridgeHandle;
  bridgeToken: string;
  activeModel?: ModelDef;
  goModels: () => void;
  atts: Attachment[];
  setAtts: (fn: (a: Attachment[]) => Attachment[]) => void;
}

function toWire(m: Message) {
  let content = m.content;
  const images: string[] = [];
  for (const a of m.attachments ?? []) {
    if (a.kind === "image" && a.url) images.push(a.url.split(",")[1] ?? "");
    else if (a.text !== undefined) content += `\n\n[ملف: ${a.name}]\n\`\`\`\n${a.text}\n\`\`\``;
    else content += `\n\n[مرفق ${a.kind}: ${a.name}]`;
  }
  return { role: m.role, content, ...(images.length ? { images } : {}) };
}

export function AttachmentView({ a, onRemove }: { a: Attachment; onRemove?: () => void }) {
  const remove = onRemove && (
    <button
      onClick={onRemove}
      className="absolute -top-2 -end-2 grid h-5 w-5 place-items-center rounded-full bg-fg text-xs text-bg"
      aria-label="إزالة"
    >
      ×
    </button>
  );
  if (a.kind === "image" && a.url)
    return (
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={a.url} alt={a.name} className="max-h-64 max-w-full rounded-xl border border-line object-cover" />
        {remove}
      </div>
    );
  if (a.kind === "video" && a.url)
    return (
      <div className="relative">
        <video src={a.url} controls className="max-h-72 max-w-full rounded-xl border border-line" />
        {remove}
      </div>
    );
  if (a.kind === "audio" && a.url)
    return (
      <div className="relative rounded-xl border border-line bg-surface p-2">
        <div className="mb-1 truncate px-1 text-xs text-muted">{a.name}</div>
        <audio src={a.url} controls className="w-64 max-w-full" />
        {remove}
      </div>
    );
  return (
    <div className="relative flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-sm">
      <span className="text-lg">{a.kind === "code" ? "📄" : "📎"}</span>
      <div className="min-w-0">
        <div className="max-w-48 truncate" dir="ltr">{a.name}</div>
        <div className="text-xs text-muted">{fmtBytes(a.size)}</div>
      </div>
      {a.url && (
        <a href={a.url} download={a.name} className="text-xs text-accent hover:underline">
          تنزيل
        </a>
      )}
      {remove}
    </div>
  );
}

const SUGGESTIONS = [
  "اشرحلي مفهوم الـ API ببساطة",
  "اكتبلي سكربت بايثون يرتب الملفات في فولدر حسب النوع",
  "لخصلي النص ده في 5 نقاط",
  "ساعدني أكتب رسالة بريد رسمية",
];

export default function Chat({ conversation, onUpdate, bridge, bridgeToken, activeModel, goModels, atts, setAtts }: Props) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [recording, setRecording] = useState(false);
  const [menu, setMenu] = useState(false);
  const [drag, setDrag] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const recRef = useRef<MediaRecorder | null>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const inputs = {
    image: useRef<HTMLInputElement>(null),
    video: useRef<HTMLInputElement>(null),
    audio: useRef<HTMLInputElement>(null),
    code: useRef<HTMLInputElement>(null),
    file: useRef<HTMLInputElement>(null),
  };

  const ready = bridge.phase === "online" && !!bridge.status?.active;

  useEffect(() => {
    if (stick.current) endRef.current?.scrollIntoView({ block: "end" });
  }, [conversation.messages]);

  useEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 220) + "px";
  }, [text]);

  const addFiles = useCallback(
    async (files: FileList | File[]) => {
      const list = await Promise.all(Array.from(files).map(fileToAttachment));
      setAtts((a) => [...a, ...list]);
    },
    [setAtts],
  );

  async function toggleRec() {
    if (recording) {
      recRef.current?.stop();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const chunks: BlobPart[] = [];
      rec.ondataavailable = (e) => chunks.push(e.data);
      rec.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        setRecording(false);
        const blob = new Blob(chunks, { type: rec.mimeType || "audio/webm" });
        const att = await blobToAttachment(blob, `تسجيل-${new Date().toLocaleTimeString("en-GB").replace(/:/g, "-")}.webm`);
        setAtts((a) => [...a, att]);
      };
      rec.start();
      recRef.current = rec;
      setRecording(true);
    } catch {
      alert("مقدرتش أوصل للميكروفون. اتأكد من الصلاحيات.");
    }
  }

  async function fetchOutput(path: string, name: string, mime?: string): Promise<Attachment | null> {
    if (!bridge.conn) return null;
    try {
      const res = await fetch(bridge.conn.url + path, { headers: { Authorization: `Bearer ${bridgeToken}` } });
      if (!res.ok) return null;
      return await blobToAttachment(await res.blob(), name, mime);
    } catch {
      return null;
    }
  }

  async function send(override?: string) {
    const content = (override ?? text).trim();
    if ((!content && atts.length === 0) || busy) return;
    if (!ready || !bridge.conn) {
      goModels();
      return;
    }
    const userMsg: Message = { id: uid(), role: "user", content, attachments: atts, createdAt: Date.now() };
    const asst: Message = { id: uid(), role: "assistant", content: "", createdAt: Date.now(), model: activeModel?.name };
    const history = [...conversation.messages, userMsg].filter((m) => !m.error && (m.role === "user" || m.content));
    onUpdate((c) => ({
      ...c,
      title: c.messages.length === 0 ? (content || userMsg.attachments?.[0]?.name || "محادثة جديدة").slice(0, 48) : c.title,
      messages: [...c.messages, userMsg, asst],
      updatedAt: Date.now(),
    }));
    setText("");
    setAtts(() => []);
    stick.current = true;
    setBusy(true);
    const ctl = new AbortController();
    abortRef.current = ctl;
    const patch = (fn: (m: Message) => Message) =>
      onUpdate((c) => ({ ...c, messages: c.messages.map((m) => (m.id === asst.id ? fn(m) : m)) }));
    try {
      const res = await fetch(bridge.conn.url + "/chat", {
        method: "POST",
        headers: { Authorization: `Bearer ${bridgeToken}`, "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.map(toWire) }),
        signal: ctl.signal,
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => null);
        throw new Error(j?.error ?? `HTTP ${res.status}`);
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      let content2 = "";
      let thinking = "";
      const outputs: { path: string; name: string; mime?: string }[] = [];
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i: number;
        while ((i = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, i).trim();
          buf = buf.slice(i + 1);
          if (!line) continue;
          const j = JSON.parse(line);
          if (j.error) throw new Error(j.error);
          if (j.delta) content2 += j.delta;
          if (j.thinking) thinking += j.thinking;
          if (j.attachments) outputs.push(...j.attachments);
          if (j.delta || j.thinking) patch((m) => ({ ...m, content: content2, thinking: thinking || undefined }));
        }
      }
      if (outputs.length) {
        const got = (await Promise.all(outputs.map((o) => fetchOutput(o.path, o.name, o.mime)))).filter(
          (x): x is Attachment => !!x,
        );
        patch((m) => ({ ...m, attachments: got }));
      }
    } catch (e) {
      const aborted = e instanceof DOMException && e.name === "AbortError";
      if (!aborted)
        patch((m) => ({
          ...m,
          error: true,
          content: m.content || `⚠️ ${e instanceof Error ? e.message : "حصل خطأ"}`,
        }));
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  const empty = conversation.messages.length === 0;

  return (
    <div
      className="relative flex h-full min-h-0 flex-col"
      onDragOver={(e) => {
        e.preventDefault();
        setDrag(true);
      }}
      onDragLeave={() => setDrag(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDrag(false);
        if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files);
      }}
    >
      {drag && (
        <div className="pointer-events-none absolute inset-3 z-20 grid place-items-center rounded-2xl border-2 border-dashed border-accent bg-accent-soft/80 text-lg font-medium">
          سيب الملفات هنا علشان تتضاف للمحادثة
        </div>
      )}

      <div
        className="min-h-0 flex-1 overflow-y-auto"
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
        }}
      >
        <div className="mx-auto w-full max-w-3xl px-4 py-6">
          {empty ? (
            <div className="grid min-h-[50vh] place-items-center text-center">
              <div>
                <div className="mx-auto mb-5 grid h-16 w-16 place-items-center rounded-2xl bg-accent text-3xl font-bold text-white">
                  Σ
                </div>
                <h1 className="text-3xl font-bold">أهلاً بيك في Sigma AI</h1>
                <p className="mt-2 text-muted">
                  {ready
                    ? `شغّال بنموذج ${activeModel?.name ?? ""}. اكتب أي حاجة أو ارفع ملفاتك.`
                    : "محتاج تشغّل نموذج الأول من قائمة النماذج."}
                </p>
                <div className="mt-6 grid gap-2 sm:grid-cols-2">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => (ready ? send(s) : goModels())}
                      className="rounded-xl border border-line bg-surface px-4 py-3 text-start text-sm transition hover:border-accent"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-6">
              {conversation.messages.map((m, idx) => {
                const last = idx === conversation.messages.length - 1;
                if (m.role === "user")
                  return (
                    <div key={m.id} className="flex flex-col items-start gap-2">
                      {m.attachments && m.attachments.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {m.attachments.map((a) => (
                            <AttachmentView key={a.id} a={a} />
                          ))}
                        </div>
                      )}
                      {m.content && (
                        <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-side px-4 py-2.5 leading-8 break-words">
                          {m.content}
                        </div>
                      )}
                    </div>
                  );
                return (
                  <div key={m.id} className="flex gap-3">
                    <div className="mt-1 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-accent text-sm font-bold text-white">
                      Σ
                    </div>
                    <div className={`min-w-0 flex-1 ${m.error ? "text-danger" : ""}`}>
                      {m.thinking && (
                        <details className="mb-2 rounded-lg border border-line px-3 py-2 text-sm text-muted">
                          <summary className="cursor-pointer">التفكير</summary>
                          <div className="mt-2 whitespace-pre-wrap">{m.thinking}</div>
                        </details>
                      )}
                      {m.content ? <Markdown text={m.content} /> : busy && last ? null : null}
                      {busy && last && <span className="caret" />}
                      {m.attachments && m.attachments.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-2">
                          {m.attachments.map((a) => (
                            <AttachmentView key={a.id} a={a} />
                          ))}
                        </div>
                      )}
                      {!busy && m.content && !m.error && (
                        <div className="mt-2 flex items-center gap-3 text-xs text-muted">
                          <button onClick={() => navigator.clipboard.writeText(m.content)} className="hover:text-fg">
                            نسخ
                          </button>
                          {m.model && <span>{m.model}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={endRef} />
            </div>
          )}
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl px-4 pb-4">
        {!ready && (
          <div className="mb-2 flex items-center justify-between gap-3 rounded-xl border border-line bg-accent-soft px-4 py-2 text-sm">
            <span>
              {bridge.phase !== "online"
                ? "البريدج مش متصل. شغّله من الشريط الجانبي."
                : "مفيش نموذج شغّال. اختار واحد من قائمة النماذج."}
            </span>
            {bridge.phase === "online" && (
              <button onClick={goModels} className="shrink-0 font-semibold text-accent hover:underline">
                فتح النماذج
              </button>
            )}
          </div>
        )}
        <div className="rounded-2xl border border-line bg-surface p-2 shadow-sm focus-within:border-accent">
          {atts.length > 0 && (
            <div className="flex flex-wrap gap-3 p-2">
              {atts.map((a) => (
                <AttachmentView key={a.id} a={a} onRemove={() => setAtts((l) => l.filter((x) => x.id !== a.id))} />
              ))}
            </div>
          )}
          <textarea
            ref={taRef}
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                send();
              }
            }}
            onPaste={(e) => {
              if (e.clipboardData.files.length) {
                e.preventDefault();
                addFiles(e.clipboardData.files);
              }
            }}
            rows={1}
            placeholder="اسأل Sigma AI أي حاجة…"
            className="max-h-56 w-full resize-none bg-transparent px-3 py-2 leading-7 outline-none placeholder:text-muted"
          />
          <div className="flex items-center justify-between px-1 pt-1">
            <div className="relative flex items-center gap-1">
              <button
                onClick={() => setMenu((v) => !v)}
                className="grid h-9 w-9 place-items-center rounded-lg text-xl text-muted hover:bg-hover hover:text-fg"
                aria-label="إرفاق"
                title="إرفاق"
              >
                +
              </button>
              <button
                onClick={toggleRec}
                className={`grid h-9 w-9 place-items-center rounded-lg hover:bg-hover ${recording ? "text-danger" : "text-muted"}`}
                title={recording ? "إيقاف التسجيل" : "تسجيل صوتي"}
              >
                {recording ? "⏹" : "🎙️"}
              </button>
              {menu && (
                <div className="absolute bottom-11 start-0 z-30 w-48 rounded-xl border border-line bg-surface p-1 shadow-lg">
                  {(
                    [
                      ["image", "🖼️ صورة"],
                      ["video", "🎞️ فيديو"],
                      ["audio", "🎧 ملف صوتي"],
                      ["code", "👨‍💻 كود"],
                      ["file", "📎 ملف"],
                    ] as const
                  ).map(([k, label]) => (
                    <button
                      key={k}
                      onClick={() => {
                        setMenu(false);
                        inputs[k].current?.click();
                      }}
                      className="block w-full rounded-lg px-3 py-2 text-start text-sm hover:bg-hover"
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
              {(
                [
                  ["image", "image/*"],
                  ["video", "video/*"],
                  ["audio", "audio/*"],
                  ["code", ".py,.js,.jsx,.ts,.tsx,.json,.html,.css,.md,.txt,.c,.cpp,.h,.java,.kt,.go,.rs,.rb,.php,.sh,.sql,.yml,.yaml,.toml,.xml,.csv"],
                  ["file", "*/*"],
                ] as const
              ).map(([k, accept]) => (
                <input
                  key={k}
                  ref={inputs[k]}
                  type="file"
                  accept={accept}
                  multiple
                  hidden
                  onChange={(e) => {
                    if (e.target.files) addFiles(e.target.files);
                    e.target.value = "";
                  }}
                />
              ))}
            </div>
            <div className="flex items-center gap-2">
              {activeModel && <span className="hidden text-xs text-muted sm:inline">{activeModel.name}</span>}
              {busy ? (
                <button
                  onClick={() => abortRef.current?.abort()}
                  className="grid h-9 w-9 place-items-center rounded-lg bg-fg text-bg"
                  title="إيقاف"
                >
                  ■
                </button>
              ) : (
                <button
                  onClick={() => send()}
                  disabled={!text.trim() && atts.length === 0}
                  className="grid h-9 w-9 place-items-center rounded-lg bg-accent text-white transition disabled:opacity-40"
                  title="إرسال"
                >
                  <span className="rotate-180">➤</span>
                </button>
              )}
            </div>
          </div>
        </div>
        <p className="mt-2 text-center text-xs text-muted">Sigma AI نماذج مفتوحة بتشتغل على جهازك — راجع الإجابات المهمة.</p>
      </div>
    </div>
  );
}
