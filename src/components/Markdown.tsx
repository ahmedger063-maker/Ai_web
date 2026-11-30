"use client";

import { useState, type ReactNode } from "react";

type Block =
  | { t: "code"; lang: string; text: string }
  | { t: "h"; level: number; text: string }
  | { t: "ul" | "ol"; items: string[] }
  | { t: "quote"; text: string }
  | { t: "hr" }
  | { t: "p"; text: string };

function parse(src: string): Block[] {
  const lines = src.replace(/\r/g, "").split("\n");
  const out: Block[] = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const fence = line.match(/^\s*```(\S*)\s*$/);
    if (fence) {
      const buf: string[] = [];
      i++;
      while (i < lines.length && !/^\s*```\s*$/.test(lines[i])) buf.push(lines[i++]);
      i++;
      out.push({ t: "code", lang: fence[1], text: buf.join("\n") });
      continue;
    }
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      out.push({ t: "h", level: h[1].length, text: h[2] });
      i++;
      continue;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(line)) {
      out.push({ t: "hr" });
      i++;
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*[-*]\s+/, ""));
      out.push({ t: "ul", items });
      continue;
    }
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) items.push(lines[i++].replace(/^\s*\d+[.)]\s+/, ""));
      out.push({ t: "ol", items });
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^>\s?/, ""));
      out.push({ t: "quote", text: buf.join("\n") });
      continue;
    }
    if (!line.trim()) {
      i++;
      continue;
    }
    const buf: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^\s*```/.test(lines[i]) &&
      !/^(#{1,4})\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+[.)]\s+/.test(lines[i]) &&
      !/^>\s?/.test(lines[i])
    )
      buf.push(lines[i++]);
    out.push({ t: "p", text: buf.join("\n") });
  }
  return out;
}

function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /(`[^`]+`)|(\*\*[^*]+\*\*)|(\*[^*\s][^*]*\*)|(\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;
  let last = 0;
  let k = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const t = m[0];
    if (m[1])
      out.push(
        <code key={k++} className="ltr-code rounded bg-hover px-1.5 py-0.5 text-[0.88em]">
          {t.slice(1, -1)}
        </code>,
      );
    else if (m[2]) out.push(<strong key={k++}>{t.slice(2, -2)}</strong>);
    else if (m[3]) out.push(<em key={k++}>{t.slice(1, -1)}</em>);
    else
      out.push(
        <a key={k++} href={m[6]} target="_blank" rel="noreferrer" className="text-accent underline">
          {m[5]}
        </a>,
      );
    last = m.index + t.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

const EXT: Record<string, string> = {
  python: "py", py: "py", javascript: "js", js: "js", typescript: "ts", ts: "ts", tsx: "tsx", jsx: "jsx",
  html: "html", css: "css", json: "json", bash: "sh", sh: "sh", java: "java", c: "c", cpp: "cpp",
  go: "go", rust: "rs", sql: "sql", yaml: "yml", yml: "yml", markdown: "md", md: "md",
};

export function CodeBlock({ lang, text }: { lang: string; text: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };
  const download = () => {
    const blob = new Blob([text], { type: "text/plain" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `code.${EXT[lang.toLowerCase()] || "txt"}`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  return (
    <div dir="ltr" className="my-3 overflow-hidden rounded-xl border border-line bg-[#1e1e24] text-left">
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-1.5 text-xs text-white/60">
        <span>{lang || "code"}</span>
        <div className="flex gap-3">
          <button onClick={download} className="hover:text-white">تنزيل</button>
          <button onClick={copy} className="hover:text-white">{copied ? "تم النسخ ✓" : "نسخ"}</button>
        </div>
      </div>
      <pre className="overflow-x-auto p-3 text-[13px] leading-relaxed text-[#e6e6ee]">
        <code>{text}</code>
      </pre>
    </div>
  );
}

export default function Markdown({ text }: { text: string }) {
  const blocks = parse(text);
  return (
    <div className="space-y-3 leading-8 break-words">
      {blocks.map((b, idx) => {
        switch (b.t) {
          case "code":
            return <CodeBlock key={idx} lang={b.lang} text={b.text} />;
          case "h": {
            const size = ["text-2xl", "text-xl", "text-lg", "text-base"][b.level - 1];
            return (
              <div key={idx} className={`${size} mt-4 font-bold`}>
                {inline(b.text)}
              </div>
            );
          }
          case "ul":
            return (
              <ul key={idx} className="list-disc space-y-1 ps-6">
                {b.items.map((it, j) => (
                  <li key={j}>{inline(it)}</li>
                ))}
              </ul>
            );
          case "ol":
            return (
              <ol key={idx} className="list-decimal space-y-1 ps-6">
                {b.items.map((it, j) => (
                  <li key={j}>{inline(it)}</li>
                ))}
              </ol>
            );
          case "quote":
            return (
              <blockquote key={idx} className="border-s-4 border-line ps-3 text-muted">
                {inline(b.text)}
              </blockquote>
            );
          case "hr":
            return <hr key={idx} className="border-line" />;
          default:
            return (
              <p key={idx} className="whitespace-pre-wrap">
                {inline(b.text)}
              </p>
            );
        }
      })}
    </div>
  );
}
