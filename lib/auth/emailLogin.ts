import "server-only";
import { randomInt } from "crypto";
import type { Payload } from "payload";
import { sendWithBrevo } from "@/lib/brevo";
import { codesMatch, hashCode, makeToken, normEmail, readToken, validEmail } from "@/lib/planner/core";
import { PasswordError, checkLogin, hasPassword, removePassword, setPassword, signOutEverywhere, signedOutAt, type PasswordApp } from "./passwords";

/**
 * Sign-in for the apps that use an emailed 6-digit code, with an optional password
 * (wedding planner, HostBook, workout). One copy, so a security fix is made once for all of them.
 *
 * - A code is kept only as a keyed hash, works for 15 minutes and allows 5 wrong tries.
 * - A session is a signed token kept on the device ("<base64 subject>.<expiry>.<signature>", see makeToken).
 *   Each app signs with its own secret, so a token from one app doesn't open another.
 * - Setting, changing or removing a password signs the person out on every other device: tokens made
 *   before that moment stop working, and the device that made the change gets a fresh token.
 */

type Doc = Record<string, unknown> & { id: string | number; codeHash?: string; expiresAt?: string; attempts?: number };
type Mail = { subject: string; html: string; text: string };
export type PasswordChange = "set" | "changed" | "removed";

export type EmailLoginOptions = {
  /** Also the key for the app's passwords and sign-outs. */
  app: PasswordApp;
  /** The secret tokens and code hashes are signed with. Changing it signs everyone out. */
  secret: () => string;
  sessionDays: number;
  /** The collection the pending codes are kept in. */
  logins: string;
  /** The app's own error type, so its routes answer with the right status. */
  fail: (message: string, status?: number) => Error;
  codeMail: (code: string, minutes: number) => Mail;
  passwordMail: (email: string, what: PasswordChange) => Mail;
};

export const CODE_MINUTES = 15;
const MAX_CODE_TRIES = 5;
const DAY_MS = 864e5;

/** The bearer token sent with a request, or "". */
export const bearerOf = (req: Request) => {
  const h = req.headers.get("authorization") ?? "";
  return h.startsWith("Bearer ") ? h.slice(7) : "";
};

export function emailLogin(o: EmailLoginOptions) {
  const ttl = o.sessionDays * DAY_MS;
  const LG = o.logins as never;
  const asAppError = (e: unknown) => (e instanceof PasswordError ? o.fail(e.message, e.status) : e);
  const emailFrom = (raw: unknown) => {
    const email = normEmail(raw);
    if (!validEmail(email)) throw o.fail("Please enter a valid email");
    return email;
  };
  const tokenFor = (email: string, now = Date.now()) => makeToken(o.secret(), email, ttl, now);

  async function startLogin(payload: Payload, raw: unknown) {
    const email = emailFrom(raw);
    const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
    await payload.delete({ collection: LG, where: { email: { equals: email } }, overrideAccess: true }).catch(() => null);
    await payload.create({
      collection: LG,
      data: { email, codeHash: hashCode(o.secret(), email, code), expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000).toISOString(), attempts: 0 } as never,
      overrideAccess: true,
    });
    await sendWithBrevo({ to: [{ email }], ...o.codeMail(code, CODE_MINUTES) });
    return { email, devCode: process.env.BREVO_API_KEY || process.env.NODE_ENV === "production" ? undefined : code };
  }

  async function verifyLogin(payload: Payload, raw: unknown, rawCode: unknown) {
    const email = normEmail(raw);
    const code = String(rawCode ?? "").replace(/\D/g, "");
    const res = await payload.find({ collection: LG, where: { email: { equals: email } }, limit: 1, sort: "-createdAt", depth: 0, overrideAccess: true });
    const row = res.docs[0] as Doc | undefined;
    if (!row || new Date(String(row.expiresAt)).getTime() < Date.now()) throw o.fail("That code has expired. Ask for a new one.", 401);
    if ((row.attempts ?? 0) >= MAX_CODE_TRIES) throw o.fail("Too many wrong tries. Ask for a new code.", 429);
    if (code.length !== 6 || !codesMatch(String(row.codeHash ?? ""), hashCode(o.secret(), email, code))) {
      await payload.update({ collection: LG, id: row.id, data: { attempts: (row.attempts ?? 0) + 1 } as never, overrideAccess: true });
      throw o.fail("That code isn't right. Check the latest email, or ask for a new code.", 401);
    }
    await payload.delete({ collection: LG, where: { email: { equals: email } }, overrideAccess: true });
    return { email, token: tokenFor(email) };
  }

  /** Email + password, for people who have set a password. */
  async function passwordLogin(payload: Payload, raw: unknown, password: unknown) {
    const email = emailFrom(raw);
    try { await checkLogin(payload, o.app, email, password); } catch (e) { throw asAppError(e); }
    return { email, token: tokenFor(email) };
  }

  /**
   * Sets, changes or removes the signed-in person's password and tells them by email. Every other
   * device is signed out; the returned token keeps this one signed in.
   */
  async function setMyPassword(payload: Payload, email: string, password: unknown, remove = false) {
    let changed = false;
    try {
      if (remove) await removePassword(payload, o.app, email);
      else changed = (await setPassword(payload, o.app, email, password)).changed;
    } catch (e) { throw asAppError(e); }
    const now = Date.now();
    await signOutEverywhere(payload, o.app, email, now);
    const what: PasswordChange = remove ? "removed" : changed ? "changed" : "set";
    await sendWithBrevo({ to: [{ email }], ...o.passwordMail(email, what) }).catch((e) => console.error(`[${o.app}-password-email]`, e));
    return { ok: true, hasPassword: !remove, token: tokenFor(email, now) };
  }

  /**
   * Who sent the request: the subject of a valid token that wasn't made before the person last signed
   * out everywhere. Subjects that aren't emails (the planner's "support:<id>") are short-lived and
   * aren't checked against sign-outs.
   */
  async function subjectOf(req: Request, payload: Payload) {
    const token = bearerOf(req);
    const subject = readToken(o.secret(), token);
    if (!subject || !validEmail(subject)) return subject;
    const issued = Number(token.split(".")[1]) - ttl;
    return issued >= (await signedOutAt(payload, o.app, subject)) ? subject : null;
  }

  /** The signed-in email, or null. */
  async function emailOf(req: Request, payload: Payload) {
    const s = await subjectOf(req, payload);
    return s && validEmail(s) ? s : null;
  }

  /** A fresh token about once a day for people who keep using the app, so they stay signed in. */
  function refreshedToken(req: Request, email: string) {
    const exp = Number(bearerOf(req).split(".")[1] ?? 0);
    if (!exp || !validEmail(email)) return undefined;
    return exp - Date.now() < ttl - DAY_MS ? tokenFor(email) : undefined;
  }

  return {
    startLogin, verifyLogin, passwordLogin, setMyPassword, subjectOf, emailOf, refreshedToken, tokenFor,
    hasPassword: (payload: Payload, email: string) => hasPassword(payload, o.app, email),
    /** A token for another subject (e.g. the planner's support view), not tied to sign-outs. */
    tokenForSubject: (subject: string, ttlMs: number) => makeToken(o.secret(), subject, ttlMs),
  };
}
