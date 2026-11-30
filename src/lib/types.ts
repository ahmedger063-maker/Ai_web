export type AttachmentKind = "image" | "video" | "audio" | "code" | "file";

export interface Attachment {
  id: string;
  name: string;
  mime: string;
  size: number;
  kind: AttachmentKind;
  /** data URL (الصور/الفيديو/الصوت/الملفات) */
  url?: string;
  /** محتوى نصي (للأكواد والملفات النصية) */
  text?: string;
}

export interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  thinking?: string;
  attachments?: Attachment[];
  model?: string;
  createdAt: number;
  error?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  messages: Message[];
  createdAt: number;
  updatedAt: number;
}

export type View = "chat" | "models" | "connectors" | "settings";
