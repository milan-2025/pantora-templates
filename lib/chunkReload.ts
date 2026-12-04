/**
 * When a page's script file fails to download (a deploy replaced it, or the CDN refused it), Next shows an error
 * instead of the page. A full reload usually fixes it: the browser fetches the current page and its current files.
 * These helpers spot that case and reload at most once per page every few minutes, so a lasting fault can't loop.
 */

const CHUNK_ERROR = /ChunkLoadError|Loading (CSS )?chunk [\w-]+ failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Importing a module script failed/i;

export function isChunkLoadError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { name?: unknown; message?: unknown };
  return e.name === "ChunkLoadError" || CHUNK_ERROR.test(String(e.message ?? ""));
}

const KEY = "pt-chunk-reload:";
export const RELOAD_GAP_MS = 5 * 60_000;

type Store = Pick<Storage, "getItem" | "setItem">;

/** True (and remembered) if this page hasn't been auto-reloaded in the last few minutes. */
export function shouldAutoReload(path: string, store: Store | null, now = Date.now()): boolean {
  if (!store) return false;
  try {
    const last = Number(store.getItem(KEY + path) || 0);
    if (last && now - last < RELOAD_GAP_MS) return false;
    store.setItem(KEY + path, String(now));
    return true;
  } catch {
    return false; // storage blocked (private mode): don't risk a reload loop
  }
}

/** Reloads the page once if `error` is a failed script download. Returns true when a reload has started. */
export function reloadOnChunkError(error: unknown): boolean {
  if (typeof window === "undefined" || !isChunkLoadError(error)) return false;
  let store: Store | null = null;
  try {
    store = window.sessionStorage;
  } catch {}
  if (!shouldAutoReload(window.location.pathname, store)) return false;
  window.location.reload();
  return true;
}
