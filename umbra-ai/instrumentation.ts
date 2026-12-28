/** Runs once when the server starts: load the built-in model ahead of the first question. */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { warmUp } = await import("./lib/ai/embedded");
    warmUp();
  }
}
