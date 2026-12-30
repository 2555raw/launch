/**
 * The public roadmap. Edit this list to add features: the /roadmap page
 * groups them by month. `status: "shipped"` items are live today and are
 * also listed under "Shipped"; everything else is a plan, not a promise.
 * Dates are ISO (YYYY-MM-DD). Leave `date` out for "sometime that month".
 */
export type RoadmapItem = {
  title: string;
  product: "Chat" | "Wallet" | "Privacy" | "Models" | "Docs" | "Apps";
  month: string; // YYYY-MM
  date?: string; // YYYY-MM-DD
  status: "shipped" | "planned";
  desc: string;
};

export const ROADMAP: RoadmapItem[] = [
  // Shipped
  { title: "Sign in with a wallet on Robinhood Chain", product: "Wallet", month: "2026-12", date: "2026-12-28", status: "shipped", desc: "Sign a message with any EVM wallet. The server checks the signature itself: no transaction, no gas, no contract." },
  { title: "Wallet balances in the chat", product: "Wallet", month: "2026-12", date: "2026-12-28", status: "shipped", desc: "See your ETH and USDG on Robinhood Chain, read live and never stored." },
  { title: "Optional token gate", product: "Wallet", month: "2026-12", date: "2026-12-28", status: "shipped", desc: "Let in only wallets that hold a token on Robinhood Chain. The balance is checked at sign-in." },
  { title: "English and Chinese", product: "Chat", month: "2026-12", date: "2026-12-28", status: "shipped", desc: "The whole app, docs included, in English or Simplified Chinese." },
  { title: "10 free messages per account", product: "Chat", month: "2026-12", date: "2026-12-28", status: "shipped", desc: "Every account gets 10 free messages in total. Only the count is stored, never what you asked. The counter sits above the message box." },
  { title: "Wipe the whole session", product: "Privacy", month: "2026-12", date: "2026-12-28", status: "shipped", desc: "One button stops running answers, deletes the session and asks the browser to clear the site's data." },
  { title: "Check the privacy yourself", product: "Privacy", month: "2026-12", date: "2026-12-28", status: "shipped", desc: "The landing page shows the server's real database schema and its latest log lines." },
  { title: "Local, Ollama, OpenAI-compatible and Claude", product: "Models", month: "2026-12", date: "2026-12-28", status: "shipped", desc: "Run the built-in engine, point it at Ollama, or connect an API. Private mode refuses anything that is not local." },

  { title: "Sign in with a passkey", product: "Chat", month: "2026-12", date: "2026-12-29", status: "shipped", desc: "Use your device's fingerprint or face to sign in, with no password and no email." },
  { title: "Open source on GitHub", product: "Docs", month: "2026-12", date: "2026-12-30", status: "shipped", desc: "The whole app is public under the MIT license at github.com/TryForgotn." },
  { title: "About 400 models through OpenRouter", product: "Models", month: "2026-12", date: "2026-12-30", status: "shipped", desc: "Turn off Private mode to pick from every chat model OpenRouter offers. Private mode still keeps you on the built-in model." },
  { title: "Bring your own API key", product: "Models", month: "2026-12", date: "2026-12-30", status: "shipped", desc: "Paste your own OpenRouter key in Models to chat without the free-message limit. The key stays in the tab and is never saved." },
  { title: "Models page, grouped by maker", product: "Models", month: "2026-12", date: "2026-12-30", status: "shipped", desc: "Every model with its maker's logo, context size and price, searchable and grouped: OpenAI, Anthropic, Google and the rest." },

  { title: "Generate images", product: "Models", month: "2026-12", date: "2026-12-30", status: "shipped", desc: "Pick an image model, such as Nano Banana or GPT Image, and it answers with pictures you can download. They stay in your tab like the rest of the chat." },

  // Next few days
  { title: "A smarter private model", product: "Models", month: "2026-12", date: "2026-12-30", status: "planned", desc: "Private mode moves to Qwen3 4B: better answers, still running only on Forgotn's own server." },
  { title: "Start a chat from the Models page", product: "Models", month: "2026-12", date: "2026-12-31", status: "planned", desc: "Click any model on the Models page to open a new chat with it already selected." },
  { title: "Edit your last message", product: "Chat", month: "2026-12", date: "2026-12-31", status: "planned", desc: "Fix a typo in your question and get a new answer, without starting over." },
  { title: "Download a chat as a file", product: "Chat", month: "2027-01", date: "2027-01-01", status: "planned", desc: "Save the open chat to your computer as a Markdown file before it disappears. Nothing is kept on the server." },
  { title: "Choose the image shape", product: "Models", month: "2027-01", date: "2027-01-01", status: "planned", desc: "Square, wide or tall: pick the shape before an image model draws." },
  { title: "Keyboard shortcuts", product: "Chat", month: "2027-01", date: "2027-01-02", status: "planned", desc: "New chat, search, stop the answer and switch model without touching the mouse." },
  { title: "Filter models by price and features", product: "Models", month: "2027-01", date: "2027-01-02", status: "planned", desc: "On the Models page, show only free models, models that read images or models that make them." },
  { title: "Read a token's price on Robinhood Chain", product: "Wallet", month: "2027-01", date: "2027-01-03", status: "planned", desc: "Ask about a token and get its live price and supply, read from the chain." },
  { title: "Your history, encrypted on your device", product: "Privacy", month: "2027-01", date: "2027-01-05", status: "planned", desc: "Optional: keep chats in your browser, encrypted with a key only you hold. Off by default." },
  { title: "More languages", product: "Chat", month: "2027-02", status: "planned", desc: "Japanese and Korean, after English and Chinese." },
  { title: "Share one answer as a link", product: "Chat", month: "2027-02", status: "planned", desc: "Turn a single answer into a link that expires. The rest of the chat stays with you." },
  { title: "Forgotn desktop app", product: "Apps", month: "2027-03", status: "planned", desc: "The built-in engine on macOS, Windows and Linux, with no server to set up." },
];
