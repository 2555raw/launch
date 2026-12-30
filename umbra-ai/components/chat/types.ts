export type Attachment = {
  id: string;
  name: string;
  kind: "text" | "image" | "pdf";
  size: number;
  text?: string;
  image?: { mime: string; data: string };
  pages?: number;
};

export type Msg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  attachments?: Attachment[];
  error?: string;
  model?: string;
  streaming?: boolean;
  /** Images the model generated, as data: URLs. Kept in this tab only. */
  images?: string[];
};

export type Conversation = {
  id: string;
  title: string;
  messages: Msg[];
  createdAt: number;
};

export type ModelInfo = { id: string; provider: string; model: string; label: string; local: boolean; vision: boolean; imageOut?: boolean; maker?: string; context?: number; priceIn?: number; priceOut?: number; /** Free messages can use it. */ freeOk?: boolean };

export type Settings = {
  model: string; // "auto" or model id
  privateOnly: boolean;
  direct: boolean;
  temperature: number;
  maxTokens: number;
  /** The user's own API key: kept in this tab's memory only, never stored. */
  apiKey: string;
};

/** An active paid plan, as the server reports it. */
export type PlanState = { id: string; creditUsd: number; until: number } | null;

export const uid = () => crypto.randomUUID();
