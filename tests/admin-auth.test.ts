import { afterEach, describe, expect, it, vi } from "vitest";
import { firstUserIsOwner, guardAdminLogin, isOwner, keepAnOwner, keepAnOwnerOnDelete, ownerOrSelf, ownersOnly } from "@/lib/cms/adminAuth";
import { resetRateLimits } from "@/lib/rateLimit";

const req = (user: unknown, extra: Record<string, unknown> = {}) => ({ user, ...extra }) as never;
const loginArgs = (email: string, ip: string) => ({
  args: { data: { email, password: "x" } },
  operation: "login",
  req: { headers: new Headers({ "x-forwarded-for": ip }) },
}) as never;

describe("admin roles", () => {
  it("owners manage admin users; editors only change their own account", () => {
    expect(isOwner({ role: "owner" })).toBe(true);
    expect(isOwner({ role: undefined })).toBe(true); // made before roles existed
    expect(isOwner({ role: "editor" })).toBe(false);
    expect(ownersOnly({ req: req({ id: "e", role: "editor" }) } as never)).toBe(false);
    expect(ownerOrSelf({ req: req({ id: "e", role: "editor" }) } as never)).toEqual({ id: { equals: "e" } });
    expect(ownerOrSelf({ req: req({ id: "o", role: "owner" }) } as never)).toBe(true);
    expect(ownerOrSelf({ req: req(null) } as never)).toBe(false);
  });
  it("the first admin is the owner, and the last owner can't be demoted or deleted", async () => {
    const count = vi.fn(async () => ({ totalDocs: 0 }));
    const payload = { count, findByID: async () => ({ id: "o", role: "owner" }) };
    expect(await firstUserIsOwner({ data: { role: "editor" }, operation: "create", req: { payload } } as never)).toMatchObject({ role: "owner" });
    await expect(keepAnOwner({ data: { role: "editor" }, operation: "update", originalDoc: { id: "o", role: "owner" }, req: { payload } } as never)).rejects.toThrow(/another admin an owner/);
    await expect(keepAnOwnerOnDelete({ id: "o", req: { payload } } as never)).rejects.toThrow(/last owner/);
    count.mockResolvedValue({ totalDocs: 1 });
    expect(await firstUserIsOwner({ data: { role: "editor" }, operation: "create", req: { payload } } as never)).toMatchObject({ role: "editor" });
    await expect(keepAnOwner({ data: { role: "editor" }, operation: "update", originalDoc: { id: "o", role: "owner" }, req: { payload } } as never)).resolves.toBeTruthy();
  });
});

describe("admin sign-in limits", () => {
  afterEach(() => { vi.unstubAllEnvs(); resetRateLimits(); });
  it("a stranger guessing can't lock the owner out from another network", () => {
    for (let i = 0; i < 10; i++) guardAdminLogin(loginArgs("owner@shop.in", "203.0.113.9"));
    expect(() => guardAdminLogin(loginArgs("owner@shop.in", "203.0.113.9"))).toThrow(/Too many tries/);
    expect(() => guardAdminLogin(loginArgs("owner@shop.in", "198.51.100.7"))).not.toThrow();
  });
  it("caps tries on one email across many networks", () => {
    for (let i = 0; i < 50; i++) guardAdminLogin(loginArgs("owner@shop.in", `10.0.${i}.1`));
    expect(() => guardAdminLogin(loginArgs("owner@shop.in", "10.9.9.9"))).toThrow(/this account/);
  });
  it("ADMIN_ALLOWED_IPS limits sign-in to those addresses", () => {
    vi.stubEnv("ADMIN_ALLOWED_IPS", "198.51.100.7, 198.51.100.8");
    expect(() => guardAdminLogin(loginArgs("a@b.in", "203.0.113.9"))).toThrow(/isn't allowed/);
    expect(() => guardAdminLogin(loginArgs("a@b.in", "198.51.100.8"))).not.toThrow();
  });
});
