const ENTITIES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" };

/**
 * Text made safe to put in HTML, both between tags and inside attribute values in either kind of quotes.
 * The one helper for every page and email the server builds as a string (null and undefined become "").
 */
export const escapeHtml = (s: unknown): string => String(s ?? "").replace(/[&<>"'`]/g, (c) => ENTITIES[c]!);
