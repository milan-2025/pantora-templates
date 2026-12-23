import { describe, expect, it } from "vitest";
import type { Payload } from "payload";
import { supportWhatsApp, whatsappHref } from "@/lib/supportWhatsApp";

const payloadWith = (whatsappNumber?: string) => ({ findGlobal: async () => ({ whatsappNumber }) }) as unknown as Payload;

describe("supportWhatsApp", () => {
  it("uses the app's own number and message first", async () => {
    expect(await supportWhatsApp(payloadWith("911111111111"), { number: "+91 98765 43210", message: "Hello" }, "Default")).toEqual({ number: "919876543210", message: "Hello" });
  });

  it("falls back to the shop's number with the app's default message", async () => {
    expect(await supportWhatsApp(payloadWith("918437512120"), { number: "" }, "Default")).toEqual({ number: "918437512120", message: "Default" });
  });

  it("is null when no number is set anywhere, or settings can't be read", async () => {
    expect(await supportWhatsApp(payloadWith(""), null, "Default")).toBeNull();
    expect(await supportWhatsApp({} as Payload, null, "Default")).toBeNull();
  });

  it("builds a wa.me link with the message", () => {
    expect(whatsappHref({ number: "919876543210", message: "Hi there!" })).toBe("https://wa.me/919876543210?text=Hi%20there!");
  });
});
