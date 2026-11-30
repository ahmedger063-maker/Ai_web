"use client";

import type { BridgeHandle } from "@/lib/bridge";
import { findModel } from "@/lib/models";
import type { Conversation, View } from "@/lib/types";

interface Props {
  view: View;
  setView: (v: View) => void;
  conversations: Conversation[];
  activeId: string;
  onSelect: (id: string) => void;
  onNew: () => void;
  onDelete: (id: string) => void;
  bridge: BridgeHandle;
  open: boolean;
  onClose: () => void;
}

const NAV: { id: View; label: string; icon: string }[] = [
  { id: "models", label: "النماذج", icon: "🧩" },
  { id: "connectors", label: "الموصّلات", icon: "🔗" },
  { id: "settings", label: "الإعدادات", icon: "⚙️" },
];

const PHASE_LABEL = {
  searching: "بيدور على البريدج…",
  online: "البريدج متصل",
  offline: "البريدج مش شغّال",
  starting: "البريدج بيشتغل…",
  unauthorized: "توكن البريدج غير مطابق",
} as const;

export default function Sidebar({ view, setView, conversations, activeId, onSelect, onNew, onDelete, bridge, open, onClose }: Props) {
  const shown = conversations.filter((c) => c.messages.length > 0).sort((a, b) => b.updatedAt - a.updatedAt);
  const dot =
    bridge.phase === "online" ? "bg-ok" : bridge.phase === "starting" || bridge.phase === "searching" ? "bg-amber-500 animate-pulse" : "bg-danger";
  const active = findModel(bridge.status?.active);

  return (
    <>
      {open && <div className="fixed inset-0 z-30 bg-black/40 md:hidden" onClick={onClose} />}
      <aside
        className={`fixed inset-y-0 start-0 z-40 flex w-72 flex-col border-e border-line bg-side transition-transform md:static md:translate-x-0 ${
          open ? "translate-x-0" : "translate-x-full rtl:translate-x-full md:translate-x-0"
        }`}
      >
        <div className="flex items-center gap-2 px-4 pb-2 pt-4">
          <div className="grid h-8 w-8 place-items-center rounded-lg bg-accent font-bold text-white">Σ</div>
          <div className="text-lg font-bold">Sigma AI</div>
        </div>

        <div className="px-3 pb-2">
          <button
            onClick={() => {
              onNew();
              onClose();
            }}
            className="flex w-full items-center gap-2 rounded-xl bg-accent px-3 py-2.5 text-sm font-medium text-white"
          >
            <span className="text-lg leading-none">+</span> محادثة جديدة
          </button>
        </div>

        <nav className="px-3">
          {NAV.map((n) => (
            <button
              key={n.id}
              onClick={() => {
                setView(n.id);
                onClose();
              }}
              className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm ${view === n.id ? "bg-hover font-semibold" : "hover:bg-hover"}`}
            >
              <span>{n.icon}</span> {n.label}
            </button>
          ))}
        </nav>

        <div className="mt-3 px-4 text-xs font-medium text-muted">المحادثات</div>
        <div className="mt-1 min-h-0 flex-1 overflow-y-auto px-3">
          {shown.length === 0 && <div className="px-2 py-3 text-xs text-muted">لسه مفيش محادثات.</div>}
          {shown.map((c) => (
            <div
              key={c.id}
              className={`group flex items-center rounded-lg ${view === "chat" && c.id === activeId ? "bg-hover" : "hover:bg-hover"}`}
            >
              <button
                onClick={() => {
                  onSelect(c.id);
                  onClose();
                }}
                className="min-w-0 flex-1 truncate px-3 py-2 text-start text-sm"
              >
                {c.title}
              </button>
              <button
                onClick={() => confirm("حذف المحادثة؟") && onDelete(c.id)}
                className="px-2 text-muted opacity-0 hover:text-danger group-hover:opacity-100"
                aria-label="حذف"
              >
                ✕
              </button>
            </div>
          ))}
        </div>

        <div className="border-t border-line p-3">
          <div className="flex items-center gap-2 text-sm">
            <span className={`h-2.5 w-2.5 rounded-full ${dot}`} />
            <span className="flex-1">{PHASE_LABEL[bridge.phase]}</span>
            {bridge.conn && (
              <span className="rounded bg-hover px-1.5 py-0.5 text-[10px] text-muted">
                {bridge.conn.kind === "local" ? "محلي" : "Actions"}
              </span>
            )}
          </div>
          {active && <div className="mt-1 truncate text-xs text-muted" dir="ltr">▶ {active.name}</div>}
          {bridge.error && <div className="mt-1 text-xs text-danger">{bridge.error}</div>}
          <div className="mt-2 flex gap-2">
            {(bridge.phase === "offline" || bridge.phase === "unauthorized") && (
              <button onClick={bridge.start} className="flex-1 rounded-lg bg-accent py-1.5 text-sm text-white">
                تشغيل على GitHub
              </button>
            )}
            {bridge.phase === "online" && bridge.conn?.kind === "actions" && (
              <button
                onClick={() => confirm("إيقاف البريدج؟ (هيتحفظ الكاش قبل الإغلاق)") && bridge.stop()}
                className="flex-1 rounded-lg border border-line py-1.5 text-sm hover:bg-hover"
              >
                إيقاف البريدج
              </button>
            )}
            <button onClick={bridge.refresh} className="rounded-lg border border-line px-3 py-1.5 text-sm hover:bg-hover" title="تحديث">
              ↻
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
