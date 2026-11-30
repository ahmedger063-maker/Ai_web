"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Chat from "./Chat";
import Connectors from "./Connectors";
import Models from "./Models";
import SettingsView from "./SettingsView";
import Sidebar from "./Sidebar";
import TokenGate from "./TokenGate";
import { useBridge } from "@/lib/bridge";
import { getUser, resolveRepo, type GhUser } from "@/lib/github";
import { findModel } from "@/lib/models";
import { KEYS, idbGet, idbSet, ls, randomToken, uid } from "@/lib/storage";
import type { Attachment, Conversation, View } from "@/lib/types";

function newConversation(): Conversation {
  const now = Date.now();
  return { id: uid(), title: "محادثة جديدة", messages: [], createdAt: now, updatedAt: now };
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [ghToken, setGhToken] = useState("");
  const [bridgeToken, setBridgeTokenState] = useState("");
  const [user, setUser] = useState<GhUser | null>(null);
  const [repo, setRepoState] = useState<string | null>(null);
  const [theme, setThemeState] = useState<"light" | "dark">("light");
  const [view, setView] = useState<View>("chat");
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [activeId, setActiveId] = useState("");
  const [atts, setAttsState] = useState<Attachment[]>([]);
  const [drawer, setDrawer] = useState(false);
  const loaded = useRef(false);

  // تحميل الحالة المحفوظة على الجهاز
  useEffect(() => {
    (async () => {
      let bt = ls.get(KEYS.bridgeToken);
      if (!bt) {
        bt = randomToken();
        ls.set(KEYS.bridgeToken, bt);
      }
      setBridgeTokenState(bt);
      setGhToken(ls.get(KEYS.ghToken) ?? "");
      setThemeState(document.documentElement.classList.contains("dark") ? "dark" : "light");
      let saved: Conversation[] = [];
      try {
        saved = (await idbGet<Conversation[]>("conversations")) ?? [];
      } catch {}
      const fresh = newConversation();
      setConvs([fresh, ...saved]);
      setActiveId(fresh.id);
      loaded.current = true;
      setReady(true);
    })();
  }, []);

  // حفظ المحادثات
  useEffect(() => {
    if (!loaded.current) return;
    const t = setTimeout(() => {
      idbSet("conversations", convs.filter((c) => c.messages.length > 0)).catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [convs]);

  // بيانات المستخدم والمستودع
  useEffect(() => {
    if (!ghToken) return;
    let dead = false;
    getUser(ghToken)
      .then((u) => !dead && setUser(u))
      .catch(() => {});
    resolveRepo(ghToken).then((r) => !dead && setRepoState(r));
    return () => {
      dead = true;
    };
  }, [ghToken]);

  const bridge = useBridge(ghToken, repo, bridgeToken);

  const updateConv = useCallback(
    (fn: (c: Conversation) => Conversation) => {
      setConvs((list) => list.map((c) => (c.id === activeId ? fn(c) : c)));
    },
    [activeId],
  );

  const newChat = useCallback(() => {
    setConvs((list) => {
      const empty = list.find((c) => c.messages.length === 0);
      if (empty) {
        setActiveId(empty.id);
        return list;
      }
      const c = newConversation();
      setActiveId(c.id);
      return [c, ...list];
    });
    setView("chat");
  }, []);

  const setAtts = useCallback((fn: (a: Attachment[]) => Attachment[]) => setAttsState(fn), []);

  if (!ready) return <div className="grid min-h-screen place-items-center text-muted">…</div>;

  if (!ghToken)
    return (
      <TokenGate
        onDone={(t) => {
          ls.set(KEYS.ghToken, t);
          setGhToken(t);
        }}
      />
    );

  const conversation = convs.find((c) => c.id === activeId) ?? convs[0];
  const activeModel = findModel(bridge.status?.active);

  return (
    <div className="flex h-dvh overflow-hidden">
      <Sidebar
        view={view}
        setView={setView}
        conversations={convs}
        activeId={activeId}
        onSelect={(id) => {
          setActiveId(id);
          setView("chat");
        }}
        onNew={newChat}
        onDelete={(id) => {
          setConvs((l) => {
            const rest = l.filter((c) => c.id !== id);
            return rest.length ? rest : [newConversation()];
          });
          if (id === activeId) newChat();
        }}
        bridge={bridge}
        open={drawer}
        onClose={() => setDrawer(false)}
      />

      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-line px-4 py-2.5 md:hidden">
          <button onClick={() => setDrawer(true)} className="text-xl" aria-label="القائمة">☰</button>
          <div className="font-bold">Sigma AI</div>
        </header>
        <div className="min-h-0 flex-1">
          {view === "chat" && conversation && (
            <Chat
              key={conversation.id}
              conversation={conversation}
              onUpdate={updateConv}
              bridge={bridge}
              bridgeToken={bridgeToken}
              activeModel={activeModel}
              goModels={() => setView("models")}
              atts={atts}
              setAtts={setAtts}
            />
          )}
          {view === "models" && <Models bridge={bridge} />}
          {view === "connectors" && (
            <Connectors
              ghToken={ghToken}
              user={user}
              repo={repo}
              onAttach={(a) => {
                setAttsState((l) => [...l, a]);
                setView("chat");
              }}
              conversations={convs}
              onRestore={(list) => {
                setConvs((cur) => {
                  const ids = new Set(cur.map((c) => c.id));
                  return [...cur, ...list.filter((c) => !ids.has(c.id))];
                });
              }}
            />
          )}
          {view === "settings" && (
            <SettingsView
              bridge={bridge}
              user={user}
              bridgeToken={bridgeToken}
              setBridgeToken={(t) => {
                ls.set(KEYS.bridgeToken, t);
                setBridgeTokenState(t);
              }}
              repo={repo}
              setRepo={setRepoState}
              onLogout={() => {
                ls.del(KEYS.ghToken);
                setGhToken("");
                setUser(null);
              }}
              theme={theme}
              setTheme={(t) => {
                ls.set(KEYS.theme, t);
                document.documentElement.classList.toggle("dark", t === "dark");
                setThemeState(t);
              }}
            />
          )}
        </div>
      </main>
    </div>
  );
}
