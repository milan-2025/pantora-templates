import { describe, it, expect, vi, beforeEach } from "vitest";
vi.mock("server-only", () => ({}));

const send = vi.fn();
vi.mock("@/lib/brevo", () => ({ sendWithBrevo: (m: unknown) => send(m) }));
const invite = { id: "1", slug: "aanya-rohan", editToken: "tok", contactEmail: "Priya.Sharma@Gmail.com", names: "Aanya & Rohan" };
vi.mock("@/lib/invites", () => ({ findInvite: async () => invite }));

import { editHint, maskEmail, startEditAccess, EditAccessError } from "@/lib/shaadi/editAccess";

const payload = () => {
  const calls: string[] = [];
  return {
    calls,
    delete: async () => { calls.push("delete"); },
    create: async () => { calls.push("create"); },
  } as never;
};

describe("maskEmail", () => {
  it("keeps the first and last letters of the name and the domain", () => {
    expect(maskEmail("Priya.Sharma@Gmail.com")).toBe("pri••••••rma@gmail.com");
    expect(maskEmail("akhil00@gmail.com")).toBe("ak•••00@gmail.com");
    expect(maskEmail("ab@x.in")).toBe("a•••@x.in");
    expect(maskEmail("a@b.co")).toBe("•••@b.co");
    expect(maskEmail("nope")).toBe("");
  });
  it("never shows the whole address", () => {
    for (const e of ["ab@b.co", "abc@b.co", "abcdef@b.co", "abcdefghijklmnop@b.co"]) expect(maskEmail(e)).not.toContain(e.split("@")[0]);
  });
});

describe("edit-access code email", () => {
  beforeEach(() => { send.mockReset(); delete process.env.BREVO_API_KEY; });

  it("offers a masked hint of the contact email", async () => {
    expect(await editHint(payload(), "aanya-rohan")).toBe("pri••••••rma@gmail.com");
  });
  it("sends the code to the contact email", async () => {
    send.mockResolvedValue({ sent: true });
    const r = await startEditAccess(payload(), "aanya-rohan", "priya.sharma@gmail.com");
    expect(r.ok).toBe(true);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0][0].to).toEqual([{ email: "priya.sharma@gmail.com" }]);
    expect(send.mock.calls[0][0].subject).toMatch(/^\d{6} is your code/);
  });
  it("sends nothing to an email that is not on the invite", async () => {
    await startEditAccess(payload(), "aanya-rohan", "stranger@gmail.com");
    expect(send).not.toHaveBeenCalled();
  });
  it("tells the couple when the email provider refuses the message", async () => {
    process.env.BREVO_API_KEY = "x";
    send.mockResolvedValue({ sent: false });
    const p = payload();
    await expect(startEditAccess(p, "aanya-rohan", "priya.sharma@gmail.com")).rejects.toBeInstanceOf(EditAccessError);
  });
});
