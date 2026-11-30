import type { Attachment, AttachmentKind } from "./types";
import { uid } from "./storage";

const TEXT_EXT =
  /\.(py|js|jsx|mjs|ts|tsx|json|html|css|scss|md|txt|c|cpp|h|hpp|java|kt|go|rs|rb|php|sh|bash|sql|yml|yaml|toml|xml|csv|ini|cfg|swift|dart|lua|r|cs|vue|svelte|log|env)$/i;

export function kindOf(name: string, mime: string): AttachmentKind {
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("audio/")) return "audio";
  if (TEXT_EXT.test(name) || mime.startsWith("text/") || mime === "application/json") return "code";
  return "file";
}

export function readAsDataURL(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

export async function fileToAttachment(file: File): Promise<Attachment> {
  const mime = file.type || "application/octet-stream";
  const kind = kindOf(file.name, mime);
  const att: Attachment = {
    id: uid(),
    name: file.name,
    mime,
    size: file.size,
    kind,
    url: await readAsDataURL(file),
  };
  if (kind === "code" && file.size <= 1_500_000) att.text = await file.text();
  return att;
}

export async function blobToAttachment(blob: Blob, name: string, mime?: string): Promise<Attachment> {
  const type = mime || blob.type || "application/octet-stream";
  return {
    id: uid(),
    name,
    mime: type,
    size: blob.size,
    kind: kindOf(name, type),
    url: await readAsDataURL(blob),
  };
}

export function fmtBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}
