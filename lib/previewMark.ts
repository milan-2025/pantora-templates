/** The mark across every free preview link (invite website, PDF replies page). Gone once the invite is paid for. */

const W = 460, H = 430;
const line = (y: number, size: number, text: string) =>
  `<text x="${W / 2}" y="${y}" font-size="${size}" fill="#fff" fill-opacity=".5" stroke="#3b1f4a" stroke-opacity=".6" stroke-width="1.6" paint-order="stroke">${text}</text>`;
const SVG =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><g transform="rotate(-28 ${W / 2} ${H / 2})" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="800" letter-spacing="2">` +
  line(170, 66, "PANDORA") + line(228, 54, "TEMPLATES") + line(280, 38, "PREVIEW ONLY") + "</g></svg>";

/** CSS background with the repeated mark. */
export const PREVIEW_MARK = `url("data:image/svg+xml,${encodeURIComponent(SVG).replace(/'/g, "%27")}")`;
export const PREVIEW_NOTE = "Preview only · not the final invite";

/** The same as HTML, added by the server to the invite website's pages. Taps go through it. */
export const previewOverlay = () =>
  `<style>.pt-preview{position:fixed;inset:0;z-index:2147483647;pointer-events:none;background:${PREVIEW_MARK} center/${W}px ${H}px}` +
  `.pt-preview b{position:absolute;top:calc(8px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);white-space:nowrap;padding:6px 14px;border-radius:99px;background:#3b1f4a;color:#fff;font:600 13px/1.3 Arial,Helvetica,sans-serif}</style>` +
  `<div class="pt-preview"><b>${PREVIEW_NOTE}</b></div>`;
/** Puts the mark at the end of a page. */
export const markPreview = (html: string) => {
  const at = html.lastIndexOf("</body>");
  return at < 0 ? html + previewOverlay() : html.slice(0, at) + previewOverlay() + html.slice(at);
};
