/**
 * Script file names for the browser bundle.
 *
 * Next names each page's script after its folder, e.g. `app/(frontend)/[slug]/page-<hash>.js`,
 * so the address holds brackets (sent as %5B…%5D) and parentheses. On the live site those files,
 * and only those, came back "404 Not Found" through the hosting CDN, which broke every page built
 * from a `[slug]` folder (product pages, contact, legal pages, blog posts). Renaming them to plain
 * characters takes the CDN's handling of those characters out of the picture.
 */

/** `app/(frontend)/[slug]/page` → `app/_frontend_/_slug_/page`. Other names are returned unchanged. */
export const safeChunkName = (name: string) => name.replace(/[[\]()]/g, "_");

type PathData = { chunk?: { name?: string | null } | null };

/**
 * Wraps a webpack file-name template (e.g. `static/chunks/[name]-[contenthash].js`) so chunks whose
 * name holds brackets or parentheses get a cleaned name; webpack still fills in the hash.
 */
export function safeFilename(template: string) {
  return (pathData: PathData) => {
    const name = pathData.chunk?.name;
    return name && /[[\]()]/.test(name) ? template.replace("[name]", safeChunkName(name)) : template;
  };
}
