"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { dispatchBridge, latestBridgeRun, readBridgeState, type RunInfo } from "./github";

export interface Conn {
  kind: "local" | "actions";
  url: string;
}

export interface DownloadState {
  status: "downloading" | "done" | "error";
  progress: number;
  error?: string;
}

export interface BridgeStatus {
  mode: string;
  version: string;
  active: string | null;
  installed: string[];
  downloads: Record<string, DownloadState>;
  engines: Record<string, boolean>;
  system: { cpus: number; memGB: number; diskFreeGB: number };
  uptimeSec: number;
}

export class BridgeError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

const LOCAL_URLS = ["http://127.0.0.1:8787", "http://localhost:8787"];

async function probe(url: string, ms: number): Promise<boolean> {
  try {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), ms);
    const res = await fetch(`${url}/discover`, { signal: ctl.signal, cache: "no-store" });
    clearTimeout(t);
    if (!res.ok) return false;
    const j = await res.json();
    return j?.app === "sigma-bridge";
  } catch {
    return false;
  }
}

/** اكتشاف تلقائي: أولًا بريدج محلي، وبعدها بريدج GitHub Actions (من فرع bridge-state) */
export async function discover(gh: { token: string; repo: string } | null): Promise<Conn | null> {
  for (const url of LOCAL_URLS) {
    if (await probe(url, 1200)) return { kind: "local", url };
  }
  if (gh) {
    const st = await readBridgeState(gh.token, gh.repo);
    if (st?.url && (await probe(st.url, 6000))) return { kind: "actions", url: st.url };
  }
  return null;
}

export async function bridgeApi<T>(
  conn: Conn,
  token: string,
  path: string,
  body?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch(conn.url + path, {
    method: body !== undefined ? "POST" : "GET",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
    cache: "no-store",
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      msg = (await res.json()).error || msg;
    } catch {}
    throw new BridgeError(res.status, msg);
  }
  return res.json();
}

export type Phase = "searching" | "online" | "offline" | "starting" | "unauthorized";

export interface BridgeHandle {
  phase: Phase;
  conn: Conn | null;
  status: BridgeStatus | null;
  run: RunInfo | null;
  repo: string | null;
  error: string;
  refresh: () => Promise<void>;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  api: <T>(path: string, body?: unknown) => Promise<T>;
}

export function useBridge(ghToken: string, repo: string | null, bridgeToken: string): BridgeHandle {
  const [conn, setConn] = useState<Conn | null>(null);
  const [status, setStatus] = useState<BridgeStatus | null>(null);
  const [run, setRun] = useState<RunInfo | null>(null);
  const [phase, setPhase] = useState<Phase>("searching");
  const [error, setError] = useState("");
  const connRef = useRef<Conn | null>(null);
  const startingUntil = useRef(0);
  const busyRef = useRef(false);
  const [fast, setFast] = useState(false);

  const refresh = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    try {
      let c = connRef.current;
      if (!c) c = await discover(repo ? { token: ghToken, repo } : null);
      if (c) {
        try {
          const st = await bridgeApi<BridgeStatus>(c, bridgeToken, "/status");
          connRef.current = c;
          setConn(c);
          setStatus(st);
          setPhase("online");
          setError("");
          setFast(Object.values(st.downloads).some((d) => d.status === "downloading"));
          return;
        } catch (e) {
          if (e instanceof BridgeError && e.status === 401) {
            connRef.current = c;
            setConn(c);
            setPhase("unauthorized");
            setError("توكن البريدج مش مطابق. شغّل البريدج من الموقع أو حدّث التوكن في الإعدادات.");
            return;
          }
          connRef.current = null;
        }
      }
      setConn(null);
      setStatus(null);
      setFast(false);
      let r: RunInfo | null = null;
      if (repo) r = await latestBridgeRun(ghToken, repo);
      setRun(r);
      const active = r && ["queued", "in_progress", "waiting", "pending", "requested"].includes(r.status);
      setPhase(active || Date.now() < startingUntil.current ? "starting" : "offline");
    } finally {
      busyRef.current = false;
    }
  }, [ghToken, repo, bridgeToken]);

  useEffect(() => {
    const first = setTimeout(refresh, 0);
    const t = setInterval(refresh, fast || phase === "starting" ? 3500 : 12000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, [refresh, fast, phase]);

  const start = useCallback(async () => {
    if (!repo) {
      setError("مش قادر أعرف مستودع Sigma AI. حدده من الإعدادات.");
      return;
    }
    try {
      setError("");
      await dispatchBridge(ghToken, repo, bridgeToken);
      startingUntil.current = Date.now() + 90_000;
      setPhase("starting");
    } catch (e) {
      setError(
        e instanceof Error
          ? `فشل تشغيل البريدج: ${e.message}. اتأكد إن التوكن عنده صلاحية workflow وإن ملف bridge.yml موجود في المستودع.`
          : "فشل تشغيل البريدج",
      );
    }
  }, [ghToken, repo, bridgeToken]);

  const api = useCallback(
    async <T,>(path: string, body?: unknown): Promise<T> => {
      if (!connRef.current) throw new BridgeError(0, "البريدج مش متصل");
      return bridgeApi<T>(connRef.current, bridgeToken, path, body ?? {});
    },
    [bridgeToken],
  );

  const stop = useCallback(async () => {
    try {
      await api("/admin/shutdown");
    } catch {}
    connRef.current = null;
    setConn(null);
    setStatus(null);
    setPhase("offline");
    startingUntil.current = 0;
  }, [api]);

  return { phase, conn, status, run, repo, error, refresh, start, stop, api };
}
