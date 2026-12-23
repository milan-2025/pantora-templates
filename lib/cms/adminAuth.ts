import { APIError, type Access, type CollectionBeforeChangeHook, type CollectionBeforeDeleteHook, type CollectionBeforeOperationHook, type FieldAccess, type Payload } from "payload";
import { clientIp, rateLimit } from "@/lib/rateLimit";

type AdminUser = { id?: unknown; role?: unknown } | null | undefined;

/**
 * An owner manages admin users (add, remove, change roles); an editor runs the shop and content.
 * Admins made before roles existed have no role and count as owners until an owner sets one.
 */
export const isOwner = (u: AdminUser) => Boolean(u) && (u!.role === "owner" || u!.role == null);

export const ownersOnly: Access = ({ req }) => isOwner(req.user as AdminUser);
/** Owners change anyone; everyone else only their own account (name, password). */
export const ownerOrSelf: Access = ({ req }) => {
  const u = req.user as AdminUser;
  if (!u) return false;
  return isOwner(u) ? true : { id: { equals: u.id } };
};
export const ownerField: FieldAccess = ({ req }) => isOwner(req.user as AdminUser);

/** The first admin ever made (the "create first user" screen) is the owner, whatever the form says. */
export const firstUserIsOwner: CollectionBeforeChangeHook = async ({ data, operation, req }) => {
  if (operation !== "create") return data;
  const others = await req.payload.count({ collection: "users", overrideAccess: true });
  return others.totalDocs === 0 ? { ...data, role: "owner" } : data;
};

const ownerWhere = { or: [{ role: { equals: "owner" } }, { role: { exists: false } }, { role: { equals: null } }] };
async function otherOwners(payload: Payload, id: unknown) {
  const r = await payload.count({ collection: "users", where: { and: [ownerWhere, { id: { not_equals: String(id) } }] } as never, overrideAccess: true });
  return r.totalDocs;
}

/** There is always at least one owner, or nobody could manage admin users any more. */
export const keepAnOwner: CollectionBeforeChangeHook = async ({ data, operation, originalDoc, req }) => {
  if (operation === "update" && isOwner(originalDoc as AdminUser) && data.role === "editor" && (await otherOwners(req.payload, originalDoc?.id)) === 0) {
    throw new APIError("Make another admin an owner first: there must always be one.", 400, null, true);
  }
  return data;
};
export const keepAnOwnerOnDelete: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const doc = await req.payload.findByID({ collection: "users", id, depth: 0, overrideAccess: true }).catch(() => null);
  if (doc && isOwner(doc as AdminUser) && (await otherOwners(req.payload, id)) === 0) {
    throw new APIError("This is the last owner. Make another admin an owner first.", 400, null, true);
  }
};

/** Admin IPs allowed to sign in (ADMIN_ALLOWED_IPS, comma separated). Empty: any address. */
const allowedIps = () => (process.env.ADMIN_ALLOWED_IPS || "").split(",").map((s) => s.trim()).filter(Boolean);

/**
 * Before every admin sign-in: an optional address allow-list, then limits per address and per email. These replace
 * Payload's lockout (5 wrong tries locks the account), which let anyone who knows an admin email keep it locked.
 */
export const guardAdminLogin: CollectionBeforeOperationHook = ({ args, operation, req }) => {
  if (operation !== "login" && operation !== "forgotPassword") return args;
  if (!req.headers?.get) return args; // Local API calls from the server itself
  const ip = clientIp({ headers: req.headers } as Request);
  const allow = allowedIps();
  if (allow.length && !allow.includes(ip)) throw new APIError("Admin sign-in isn't allowed from this network.", 403, null, true);
  const email = String((args as { data?: { email?: unknown } }).data?.email ?? "").trim().toLowerCase();
  if (!rateLimit(`admin-${operation}:ip:${ip}`, 10, 15 * 60_000)) throw new APIError("Too many tries. Please wait 15 minutes.", 429, null, true);
  if (email && !rateLimit(`admin-${operation}:email:${email}`, 50, 60 * 60_000)) throw new APIError("Too many tries for this account. Please wait an hour.", 429, null, true);
  return args;
};
