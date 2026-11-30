import { KEYS, ls } from "./storage";

const API = "https://api.github.com";

export class GhError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function gh(token: string, path: string, init: RequestInit = {}, accept = "application/vnd.github+json") {
  const res = await fetch(path.startsWith("http") ? path : API + path, {
    ...init,
    cache: "no-store",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: accept,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
      ...(init.headers || {}),
    },
  });
  if (!res.ok) {
    let msg = res.statusText;
    try {
      msg = (await res.json()).message || msg;
    } catch {}
    throw new GhError(res.status, msg);
  }
  return res;
}

export interface GhUser {
  login: string;
  name: string | null;
  avatar_url: string;
}

export async function getUser(token: string): Promise<GhUser> {
  return (await gh(token, "/user")).json();
}

/** لو الموقع شغال على GitHub Pages بنعرف المستودع من الرابط تلقائيًا */
export function repoFromLocation(): string | null {
  if (typeof location === "undefined") return null;
  const host = location.hostname;
  if (!host.endsWith(".github.io")) return null;
  const owner = host.split(".")[0];
  const first = location.pathname.split("/").filter(Boolean)[0];
  return `${owner}/${first || host}`;
}

export async function resolveRepo(token: string): Promise<string | null> {
  const saved = ls.get(KEYS.repo);
  if (saved) return saved;
  const fromLoc = repoFromLocation();
  if (fromLoc) return fromLoc;
  const envRepo = process.env.NEXT_PUBLIC_SIGMA_REPO;
  if (envRepo) return envRepo;
  try {
    const user = await getUser(token);
    for (const name of ["sigma-ai", "Sigma-Ai", "Sigma-AI", "sigma-Ai"]) {
      try {
        await gh(token, `/repos/${user.login}/${name}`);
        return `${user.login}/${name}`;
      } catch {}
    }
  } catch {}
  return null;
}

export interface BridgeState {
  url: string | null;
  startedAt?: string;
  runId?: string;
}

export async function readBridgeState(token: string, repo: string): Promise<BridgeState | null> {
  try {
    const res = await gh(
      token,
      `/repos/${repo}/contents/bridge.json?ref=bridge-state&t=${Date.now()}`,
      {},
      "application/vnd.github.raw+json",
    );
    return JSON.parse(await res.text());
  } catch {
    return null;
  }
}

export async function dispatchBridge(token: string, repo: string, bridgeToken: string) {
  const info = await (await gh(token, `/repos/${repo}`)).json();
  await gh(token, `/repos/${repo}/actions/workflows/bridge.yml/dispatches`, {
    method: "POST",
    body: JSON.stringify({
      ref: info.default_branch,
      inputs: { bridge_token: bridgeToken, auto_restart: "true" },
    }),
  });
}

export interface RunInfo {
  status: string;
  conclusion: string | null;
  html_url: string;
  created_at: string;
}

export async function latestBridgeRun(token: string, repo: string): Promise<RunInfo | null> {
  try {
    const data = await (
      await gh(token, `/repos/${repo}/actions/workflows/bridge.yml/runs?per_page=1`)
    ).json();
    return data.workflow_runs?.[0] ?? null;
  } catch {
    return null;
  }
}

export interface RepoItem {
  full_name: string;
  private: boolean;
  description: string | null;
  default_branch: string;
  updated_at: string;
}

export async function listRepos(token: string): Promise<RepoItem[]> {
  return (await gh(token, "/user/repos?per_page=50&sort=updated")).json();
}

export interface ContentItem {
  name: string;
  path: string;
  type: "file" | "dir";
  size: number;
}

export async function listContents(token: string, repo: string, path: string): Promise<ContentItem[]> {
  const data = await (await gh(token, `/repos/${repo}/contents/${path}`)).json();
  const arr: ContentItem[] = Array.isArray(data) ? data : [data];
  return arr.sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name) : a.type === "dir" ? -1 : 1));
}

export async function readRepoFile(token: string, repo: string, path: string): Promise<string> {
  const res = await gh(token, `/repos/${repo}/contents/${path}`, {}, "application/vnd.github.raw+json");
  return res.text();
}

const toB64 = (s: string) => btoa(unescape(encodeURIComponent(s)));

/** نسخة احتياطية للمحادثات (نصوص فقط) على فرع sigma-data */
export async function backupChats(token: string, repo: string, json: string) {
  const branch = "sigma-data";
  try {
    await gh(token, `/repos/${repo}/git/ref/heads/${branch}`);
  } catch (e) {
    if (!(e instanceof GhError) || e.status !== 404) throw e;
    const info = await (await gh(token, `/repos/${repo}`)).json();
    const ref = await (await gh(token, `/repos/${repo}/git/ref/heads/${info.default_branch}`)).json();
    await gh(token, `/repos/${repo}/git/refs`, {
      method: "POST",
      body: JSON.stringify({ ref: `refs/heads/${branch}`, sha: ref.object.sha }),
    });
  }
  let sha: string | undefined;
  try {
    sha = (await (await gh(token, `/repos/${repo}/contents/chats.json?ref=${branch}`)).json()).sha;
  } catch {}
  await gh(token, `/repos/${repo}/contents/chats.json`, {
    method: "PUT",
    body: JSON.stringify({
      message: `Sigma AI backup ${new Date().toISOString()}`,
      content: toB64(json),
      branch,
      sha,
    }),
  });
}

export async function restoreChats(token: string, repo: string): Promise<string> {
  const res = await gh(
    token,
    `/repos/${repo}/contents/chats.json?ref=sigma-data`,
    {},
    "application/vnd.github.raw+json",
  );
  return res.text();
}
