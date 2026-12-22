import type { AdminViewServerProps } from "payload";
import { DefaultTemplate } from "@payloadcms/next/templates";
import { Gutter } from "@payloadcms/ui";
import Link from "next/link";
import { redirect } from "next/navigation";
import { formatINR } from "@/lib/format";
import { APPS, STAGES, TABS, type OpenStage, type Person, type Tab, tabOf, wonItems } from "@/lib/followups/core";
import { loadPeople } from "@/lib/followups/server";
import { FollowUpRow } from "./FollowUpRow";
import css from "./followUps.module.css";

const PER_PAGE = 25;
const PATH = "/admin/follow-ups";

/**
 * Admin page: everyone who is on a free trial, started a payment without finishing it, or let a plan end, over all
 * products, with WhatsApp, email and call buttons and a history per person.
 */
export async function FollowUps({ initPageResult, params, searchParams }: AdminViewServerProps) {
  const { req } = initPageResult;
  if (!req.user) redirect(`/admin/login?redirect=${PATH}`);

  const sp = (searchParams ?? {}) as Record<string, string | string[] | undefined>;
  const get = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const tab: Tab = get("tab") in TABS ? (get("tab") as Tab) : "todo";
  const product = get("product"), stage = get("stage") in STAGES ? (get("stage") as OpenStage) : "", q = get("q").trim();

  const { people, optedOut, failed } = await loadPeople(req.payload);

  const shop = new Map<string, string>();
  for (const p of people) for (const i of [...p.open, ...p.bought]) if (i.product.startsWith("shop:")) shop.set(i.product, i.label);

  const needle = q.toLowerCase(), digits = q.replace(/\D/g, "");
  // On "Bought after contact" the product filter looks at what they bought; everywhere else at what is still open.
  const matches = (p: Person, t: Tab) =>
    (t === "won" ? wonItems(p) : p.open).some((i) => (!product || i.product === product) && (!stage || t === "won" || i.stage === stage)) &&
    (!needle || `${p.name} ${p.email}`.toLowerCase().includes(needle) || (digits.length >= 4 && p.phone.includes(digits)));

  const byTab: Record<Tab, Person[]> = { todo: [], waiting: [], won: [], closed: [] };
  for (const p of people) {
    const t = tabOf(p);
    if (t && matches(p, t)) byTab[t].push(p);
  }
  const rows = byTab[tab];
  const pages = Math.max(1, Math.ceil(rows.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(get("page"), 10) || 1));
  const shown = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const href = (over: Record<string, string>) => {
    const s = new URLSearchParams(Object.entries({ tab, product, stage, q, ...over }).filter(([, v]) => v));
    return `${PATH}?${s}`;
  };
  const live = [...byTab.todo, ...byTab.waiting];
  const unpaid = live.flatMap((p) => p.open.filter((i) => i.stage === "unpaid" && (!product || i.product === product)));

  return (
    <DefaultTemplate
      i18n={req.i18n}
      locale={initPageResult.locale}
      params={params}
      payload={req.payload}
      permissions={initPageResult.permissions}
      searchParams={searchParams}
      user={req.user || undefined}
      visibleEntities={initPageResult.visibleEntities}
    >
      <Gutter>
        <h1 className={css.title}>Follow-ups</h1>
        <p className={css.intro}>
          People who tried a product or started paying but haven&apos;t bought yet. The list updates itself; anyone who pays leaves it.
          {unpaid.length > 0 && <> Unfinished payments here add up to <b>{formatINR(unpaid.reduce((s, i) => s + (i.amount ?? 0), 0))}</b>.</>}
        </p>
        {failed.length > 0 && <p className={css.warning} role="alert">Couldn&apos;t read: {failed.join("; ")}. Everyone else is shown. Please reload in a minute.</p>}

        <nav className={css.tabs} aria-label="Follow-up lists">
          {(Object.keys(TABS) as Tab[]).map((t) => (
            <Link key={t} href={href({ tab: t })} className={css.tab} aria-current={t === tab ? "page" : undefined}>
              {TABS[t]} <span className={css.count}>{byTab[t].length}</span>
            </Link>
          ))}
        </nav>

        <form method="get" className={css.filters}>
          <input type="hidden" name="tab" value={tab} />
          <label className={css.field}>
            Product
            <select name="product" defaultValue={product}>
              <option value="">All products</option>
              <optgroup label="Apps">
                {Object.entries(APPS).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </optgroup>
              {shop.size > 0 && (
                <optgroup label="Shop">
                  {[...shop].sort((a, b) => a[1].localeCompare(b[1])).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
                </optgroup>
              )}
            </select>
          </label>
          {tab !== "won" && (
            <label className={css.field}>
              Why they&apos;re here
              <select name="stage" defaultValue={stage}>
                <option value="">Any reason</option>
                {Object.entries(STAGES).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </label>
          )}
          <label className={css.field}>
            Name, email or phone
            <input type="search" name="q" defaultValue={q} />
          </label>
          <button type="submit" className="btn btn--style-secondary btn--size-small" style={{ margin: 0 }}>Filter</button>
          {(product || stage || q) && <Link href={`${PATH}?tab=${tab}`}>Clear</Link>}
        </form>

        {shown.length === 0 && (
          <p className={css.empty}>
            {product || stage || q ? "Nobody matches these filters." : { todo: "Nobody to contact right now.", waiting: "Nobody is waiting for a next message.", won: "Nobody has bought after a message yet.", closed: "Nobody is marked as not interested." }[tab]}
          </p>
        )}
        <ul className={css.list}>
          {shown.map((p) => (
            <FollowUpRow key={p.key} person={p} won={tab === "won" ? wonItems(p) : []} optedOut={optedOut.has(p.email)} site={(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/+$/, "")} />
          ))}
        </ul>

        {pages > 1 && (
          <nav className={css.pager} aria-label="Pages">
            {page > 1 && <Link href={href({ page: String(page - 1) })}>← Newer</Link>}
            <span>Page {page} of {pages}</span>
            {page < pages && <Link href={href({ page: String(page + 1) })}>Older →</Link>}
          </nav>
        )}
      </Gutter>
    </DefaultTemplate>
  );
}
