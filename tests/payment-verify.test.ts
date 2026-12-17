import { describe, expect, it, vi } from "vitest";

const update = vi.fn();
const order = { id: "1", orderId: "order_x", paymentStatus: "pending" };
vi.mock("@/lib/cms/queries", () => ({ getPayloadClient: async () => ({ find: async () => ({ docs: [order] }), update }) }));
vi.mock("@/lib/payments", () => ({ getPaymentProvider: () => ({ verify: async () => ({ ok: false }) }) }));
vi.mock("@/lib/fulfil", () => ({ markOrderPaid: vi.fn() }));

describe("payment verify", () => {
  it("a check that fails changes nothing on the order (anyone can call this with an order id)", async () => {
    const { POST } = await import("../app/api/payment/verify/route");
    const res = await POST(new Request("http://x/api/payment/verify", { method: "POST", body: JSON.stringify({ orderId: "order_x", payload: { razorpay_signature: "bad" } }) }));
    expect(res.status).toBe(402);
    expect(update).not.toHaveBeenCalled();
  });
});
