import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { WorkflowError, type Purpose, type ReviewSession } from "@/lib/events/types";

export const digest = (value: string) =>
  createHash("sha256").update(value).digest("hex");

export const keyedDigest = (secret: string, value: string) =>
  createHmac("sha256", secret).update(value).digest("hex");

export const opaqueToken = (secret: string, id: string, purpose: Purpose, nonce: string) =>
  createHmac("sha256", secret).update(`${id}:${purpose}:${nonce}`).digest("base64url");

export function equal(a: string, b: string) {
  const left = Buffer.from(a), right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

export function signSession(session: Omit<ReviewSession, "csrf">, secret: string) {
  const payload: ReviewSession = { ...session, csrf: randomBytes(24).toString("base64url") };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return { cookie: `${encoded}.${keyedDigest(secret, encoded)}`, session: payload };
}

export function readSession(cookie: string, secret: string, now = Date.now()): ReviewSession | undefined {
  if (cookie.length > 2048) return;
  const [encoded, signature, extra] = cookie.split(".");
  if (!encoded || !signature || extra || !equal(signature, keyedDigest(secret, encoded))) return;
  try {
    const session = JSON.parse(Buffer.from(encoded, "base64url").toString()) as ReviewSession;
    if (typeof session.exp !== "number" || session.exp <= now || typeof session.csrf !== "string" ||
        !/^[a-f0-9-]{36}$/.test(session.id) || !["verify", "review"].includes(session.purpose) || !/^[a-f0-9]{64}$/.test(session.tokenHash)) return;
    return session;
  } catch { return; }
}

export function quotaEmail(email: string) {
  const [local = "", domain = ""] = email.toLowerCase().split("@");
  return ["gmail.com", "googlemail.com"].includes(domain) ? `${local.split("+")[0]!.replaceAll(".", "")}@gmail.com` : email.toLowerCase();
}

/** Only trust a header when the hosting proxy overwrites it on every request. */
export function clientAddress(request: Request, local: boolean): string {
  if (local) return "local-development";
  const header = process.env.EVENT_TRUSTED_IP_HEADER ||
    (process.env.VERCEL === "1" ? "x-vercel-forwarded-for" : "");
  if (!header || !/^[a-z0-9-]+$/.test(header)) {
    throw new WorkflowError(503, "Event submissions are temporarily unavailable.");
  }
  const address = request.headers.get(header)?.trim();
  // Reject ambiguous proxy chains instead of trusting a caller-selected address.
  if (!address || !isIP(address)) {
    throw new WorkflowError(503, "Event submissions are temporarily unavailable.");
  }
  return address;
}
