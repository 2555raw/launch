import "server-only";
import { cookies } from "next/headers";
import { LANG_COOKIE, makeT, parseLang, type Lang } from "./index";

/** Language chosen by the visitor (a preference cookie set by /api/lang), English by default. */
export async function getLang(): Promise<Lang> {
  return parseLang((await cookies()).get(LANG_COOKIE)?.value);
}

export async function getT() {
  return makeT(await getLang());
}
