import { NextResponse } from "next/server";
import { getPayloadClient } from "@/lib/cms/queries";
import { signDownload } from "@/lib/cms/downloadToken";
import { claimDownload } from "@/lib/cms/downloadLimit";
import type { Product, ProductFile } from "@/payload-types";

export const dynamic = "force-dynamic";

/**
 * Personal download link from the delivery email / success page.
 * Only paid orders get through; they're redirected to a signed link that expires in 10 minutes. Each order's link
 * works a limited number of times in all (lib/cms/downloadLimit.ts), so a forwarded email doesn't share the files forever.
 */
export async function GET(req: Request, { params }: { params: Promise<{ orderId: string }> }) {
  const { orderId } = await params;
  const payload = await getPayloadClient();
  const found = await payload.find({ collection: "orders", where: { orderId: { equals: orderId } }, limit: 1, depth: 2 });
  const order = found.docs[0];

  if (!order || order.paymentStatus !== "paid") {
    return NextResponse.json({ error: "This download link isn't valid." }, { status: 403 });
  }

  // ?item=bonus → the quick-order bonus (only for orders that earned it)
  // ?item=addon-<productId> → an upsell product bought with this order
  // &file=<rowId> → one of that product's "More files & links" instead of its main download file
  const sp = new URL(req.url).searchParams;
  const item = sp.get("item") ?? "";
  const extraId = sp.get("file");
  let product = order.product as Product | undefined;
  let file: ProductFile | undefined;
  if (item === "bonus") {
    if (!order.bonusIncluded) return NextResponse.json({ error: "This order doesn't include the bonus." }, { status: 403 });
    file = product?.bonus?.file as ProductFile | undefined;
  } else {
    if (item.startsWith("addon-")) {
      const addonId = item.slice("addon-".length);
      const line = (order.addOns ?? []).find((a) => a.product && String(typeof a.product === "object" ? a.product.id : a.product) === addonId);
      if (!line) return NextResponse.json({ error: "This order doesn't include that add-on." }, { status: 403 });
      product = typeof line.product === "object" ? (line.product as Product) : undefined;
    }
    file = (
      extraId ? product?.extraFiles?.find((row) => row.id === extraId)?.file : product?.downloadFile
    ) as ProductFile | undefined;
  }
  if (!file?.filename || !file.url) {
    return NextResponse.json(
      { error: "The file isn't available yet. Please contact us and we'll send it to you." },
      { status: 404 },
    );
  }

  if (!(await claimDownload(payload, order))) {
    return NextResponse.json(
      { error: "This download link has reached its download limit. Reply to your order email and we'll turn it back on for you." },
      { status: 429, headers: { "Cache-Control": "no-store" } },
    );
  }

  const { exp, sig } = signDownload(file.filename);
  // Redirect with a *relative* link so the browser stays on the domain the visitor is using.
  // (Behind a hosting proxy, req.url is the internal address, e.g. https://0.0.0.0:3000.)
  const target = new URL(file.url, "http://placeholder.local");
  target.searchParams.set("exp", exp);
  target.searchParams.set("sig", sig);
  return new Response(null, {
    status: 302,
    headers: { Location: target.pathname + target.search, "Cache-Control": "no-store" },
  });
}
