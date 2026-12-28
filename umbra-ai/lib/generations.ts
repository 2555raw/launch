import "server-only";

/**
 * Generations that are running right now, by user. Held only in memory so
 * that "end session" and "delete everything" can stop them at once.
 */
const running = new Map<string, Set<AbortController>>();

export function track(userId: string, ctrl: AbortController) {
  let set = running.get(userId);
  if (!set) running.set(userId, (set = new Set()));
  set.add(ctrl);
  return () => {
    set!.delete(ctrl);
    if (!set!.size) running.delete(userId);
  };
}

export function abortAllForUser(userId: string) {
  const set = running.get(userId);
  if (!set) return 0;
  const n = set.size;
  for (const c of set) c.abort();
  running.delete(userId);
  return n;
}

export function runningCount(userId: string) {
  return running.get(userId)?.size ?? 0;
}
