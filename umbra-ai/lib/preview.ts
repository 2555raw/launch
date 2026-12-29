/**
 * Private preview while the site is in coming-soon mode.
 *
 * Set PREVIEW_KEY in the environment. Opening /?preview=<key> once stores an
 * httpOnly cookie holding a hash of the key (never the key itself), and that
 * browser then sees the full site. /?preview=off removes it. Without
 * PREVIEW_KEY nobody can get past the launch page.
 * Works in both the edge middleware and Node (Web Crypto only).
 */
export const PREVIEW_COOKIE = "forgotn_preview";

export async function previewToken(key = process.env.PREVIEW_KEY || ""): Promise<string | null> {
  if (key.length < 16) return null; // too short to be a real secret: preview is off
  const data = new TextEncoder().encode(`forgotn-preview:${key}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function isPreview(cookieValue: string | undefined): Promise<boolean> {
  const token = await previewToken();
  if (!token || !cookieValue || cookieValue.length !== token.length) return false;
  let diff = 0;
  for (let i = 0; i < token.length; i++) diff |= token.charCodeAt(i) ^ cookieValue.charCodeAt(i);
  return diff === 0;
}
