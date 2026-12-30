export type ChatRole = "system" | "user" | "assistant";

export type ChatImage = { mime: string; data: string /* base64, no prefix */ };

export type ChatMessage = {
  role: ChatRole;
  content: string;
  images?: ChatImage[];
};

export type ModelInfo = {
  /** Stable id used by the UI: "<provider>:<model>" */
  id: string;
  provider: string;
  model: string;
  label: string;
  /** true = the data never leaves machines you control (this server or a private-network host). */
  local: boolean;
  vision: boolean;
  /** true = the model can answer with images it generates. */
  imageOut?: boolean;
  /** Who made the model, e.g. "Anthropic" (when the provider says). */
  maker?: string;
  /** Context window in tokens (when the provider says). */
  context?: number;
  /** USD per million input / output tokens (when the provider says). */
  priceIn?: number;
  priceOut?: number;
};

export type GenerateOptions = {
  temperature: number;
  maxTokens: number;
  signal: AbortSignal;
  /** A key the user pasted for this request only. Never stored or logged. */
  apiKey?: string;
  /** Ask the model for images as well as text. */
  imageOut?: boolean;
  /** Called with what the provider reports the request cost, when it does. */
  onUsage?: (u: { costUsd?: number; inTokens?: number; outTokens?: number }) => void;
};

/** A piece of an answer: text, or an image the model generated (a data: URL). */
export type StreamChunk = string | { image: string };

export type ProviderPolicy = {
  /** Who processes the text. */
  processor: string;
  /** Where it runs. */
  location: string;
  /** What is sent. */
  sent: string;
  /** Retention as published by the processor, or what this code does. */
  retention: string;
  /** Link to the processor's own policy, when there is one. */
  policyUrl?: string;
};

export interface Provider {
  id: string;
  label: string;
  local: boolean;
  configured(): boolean;
  policy(): ProviderPolicy;
  listModels(): Promise<ModelInfo[]>;
  /** Yields text chunks. Must stop promptly when opts.signal aborts. */
  stream(model: string, messages: ChatMessage[], opts: GenerateOptions): AsyncIterable<StreamChunk>;
}

export class ProviderError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}
