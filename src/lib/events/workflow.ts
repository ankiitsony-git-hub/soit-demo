import { randomBytes, randomUUID } from "node:crypto";
import {
  WorkflowError,
  type Effects,
  type ReviewAcknowledgment,
  type EventRequest,
  type Purpose,
  type RequestRecord,
  type ReviewSession,
  type WorkflowOptions,
  type WorkflowStore,
} from "./types";
import { digest, equal, keyedDigest, opaqueToken, quotaEmail } from "../server/events/security";

import {
  isDisposableEmail,
  disposableEmailMessage,
  normalizeCoordinatorPhone,
  isValidGoogleDriveUrl,
  invalidGoogleDriveUrlMessage,
} from "./submission";
import { submissionConsentVersion } from "./policy";

export function parseEventRequest(value: unknown): EventRequest {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid request");
  const input = value as Record<string, unknown>;
  // Explicit allowlist prevents a caller from setting status, request IDs, or approval tokens.
  const keys = [
    "name",
    "email",
    "title",
    "description",
    "organizer",
    "coordinatorName",
    "coordinatorPhone",
    "consentVersion",
    "consentAccepted",
    "location",
    "start",
    "end",
    "registrationUrl",
    "documentUrl",
    "category",
  ];
  if (Object.keys(input).some(key => !keys.includes(key))) throw new Error("Unexpected request field");
  if (input.category !== "soit-event") throw new Error("Only SoIT event requests are accepted");
  const text = (key: string, max: number, optional = false) => {
    const value = input[key];
    if (optional && (value === undefined || value === null)) return "";
    if (typeof value !== "string" || value.length > max || (!optional && !value.trim()) || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value)) throw new Error(`Invalid ${key}`);
    return value.trim();
  };
  const email = text("email", 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Invalid email");
  if (isDisposableEmail(email)) throw new WorkflowError(400, disposableEmailMessage);
  if (input.consentAccepted !== true || input.consentVersion !== submissionConsentVersion) throw new WorkflowError(400, "Please read and accept the current submission guidelines.");
  const coordinatorPhone = normalizeCoordinatorPhone(text("coordinatorPhone", 40));
  if (!coordinatorPhone) throw new WorkflowError(400, "Enter the coordinator’s phone number with country code, for example +91 98765 43210.");
  const start = text("start", 35), end = text("end", 35);
  const zoned = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
  const validDate = (date: string) => {
    if (!zoned.test(date) || !Number.isFinite(Date.parse(date))) return false;
    const calendarDate = date.slice(0, 10);
    return new Date(`${calendarDate}T00:00:00Z`).toISOString().slice(0, 10) === calendarDate;
  };
  if (![start, end].every(validDate) || Date.parse(end) <= Date.parse(start)) throw new Error("Provide valid event dates with end after start");
  const registrationUrl = text("registrationUrl", 2048, true);
  if (registrationUrl) {
    const url = new URL(registrationUrl);
    if (url.protocol !== "https:" || url.username || url.password) throw new Error("Registration link must use HTTPS");
  }
  const documentUrl = text("documentUrl", 2048, true);
  if (documentUrl && !isValidGoogleDriveUrl(documentUrl)) {
    throw new WorkflowError(400, invalidGoogleDriveUrlMessage);
  }
  return {
    name: text("name", 120),
    email,
    title: text("title", 160),
    description: text("description", 5000),
    organizer: text("organizer", 160),
    coordinatorName: text("coordinatorName", 120),
    coordinatorPhone, consentVersion: submissionConsentVersion,
    location: text("location", 240),
    start,
    end,
    registrationUrl,
    ...(documentUrl ? { documentUrl } : {}),
    category: "soit-event",
  };
}

const day = 24 * 60 * 60 * 1000;

export class EventWorkflow {
  constructor(
    private store: WorkflowStore,
    private options: WorkflowOptions,
    private effects: Effects,
  ) {}

  private reviewers() {
    return this.options.reviewers ?? [{ id: "primary", name: "Primary reviewer", email: this.options.reviewer }];
  }

  private now() { return this.options.now?.() ?? Date.now(); }

  private path(id: string) {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw new WorkflowError(404, "Request not found.");
    return `eventRequests/${id}`;
  }

  async create(event: EventRequest, key: string, ip: string) {
    if (!/^[a-f0-9-]{36}$/.test(key)) throw new WorkflowError(400, "A valid submission key is required.");
    if (isDisposableEmail(event.email)) throw new WorkflowError(400, disposableEmailMessage);
    if (event.consentVersion !== submissionConsentVersion || !event.coordinatorPhone || !normalizeCoordinatorPhone(event.coordinatorPhone)) throw new WorkflowError(400, "Valid coordinator contact details and submission consent are required.");
    const allowed = this.options.allowed ?? ["*"];
    const allowAll = allowed.length === 0 || allowed.includes("*");
    if (!allowAll && !allowed.includes(event.email)) throw new WorkflowError(403, "This email address is not eligible to submit an event.");
    if (!Number.isFinite(Date.parse(event.end)) || Date.parse(event.end) <= this.now()) throw new WorkflowError(400, "The event must end in the future.");
    const id = randomUUID(), now = this.now(), bodyHash = digest(JSON.stringify(event));
    const result = await this.store.transaction(async tx => {
      const keyPath = `eventKeys/${digest(key)}`;
      const existing = await tx.get<{ id: string; bodyHash: string }>(keyPath);
      if (existing) {
        if (existing.bodyHash !== bodyHash) throw new WorkflowError(409, "This submission key was already used. Start a new request.");
        return { id: existing.id, duplicate: true };
      }
      const buckets = [
        { id: `email-${keyedDigest(this.options.secret, quotaEmail(event.email))}-${Math.floor(now / day)}`, max: this.options.limits?.emailPerDay ?? 3 },
        { id: `ip-${keyedDigest(this.options.secret, ip)}-${Math.floor(now / 3_600_000)}`, max: this.options.limits?.ipPerHour ?? 10 },
        { id: `global-${Math.floor(now / day)}`, max: this.options.limits?.totalPerDay ?? 25 },
      ];
      const counts = await Promise.all(buckets.map(bucket => tx.get<{ count: number }>(`eventQuotas/${bucket.id}`)));
      const meta = await tx.get<{ nextRow: number }>("eventMeta/rows");
      if (buckets.some((bucket, i) => (counts[i]?.count ?? 0) >= bucket.max)) throw new WorkflowError(429, "Request limit reached. Please try again later.");
      const row = meta?.nextRow ?? 2;
      // Requests and buffer Requests_2 each hold 9,999 records (rows 2 to 10,000).
      if (row > 19999) throw new WorkflowError(503, "Event submissions are temporarily unavailable. Please contact the Website Team.");
      const requireVerification = this.options.requireVerification ?? false;
      const verifyNonce = randomBytes(32).toString("base64url"), reviewNonce = randomBytes(32).toString("base64url");
      const record: RequestRecord = {
        id, event, createdAt: now,
        consent: { version: submissionConsentVersion, acceptedAt: now },
        reviewRecipients: this.reviewers().map(reviewer => ({ ...reviewer, state: "queued" })),
        status: requireVerification ? "Awaiting verification" : "Pending",
        row, verifyNonce, reviewNonce,
        verifyHash: digest(opaqueToken(this.options.secret, id, "verify", verifyNonce)),
        reviewHash: digest(opaqueToken(this.options.secret, id, "review", reviewNonce)),
        verifyExpires: requireVerification ? now + day : 0,
        reviewExpires: now + 7 * day,
        revision: 1, syncedRevision: 0,
        mail: {
          verify: requireVerification ? "queued" : "skipped",
          review: "queued",
        },
        mailIds: {},
        audit: [{ at: now, action: "Submitted", actor: event.email }],
      };
      tx.set(this.path(id), record);
      tx.set(keyPath, { id, bodyHash });
      tx.set("eventMeta/rows", { nextRow: row + 1 });
      buckets.forEach((bucket, i) => tx.set(`eventQuotas/${bucket.id}`, { count: (counts[i]?.count ?? 0) + 1 }));
      return { id, duplicate: false };
    });
    return result;
  }

  async get(id: string) {
    const record = await this.store.transaction(tx => tx.get<RequestRecord>(this.path(id)));
    if (!record) throw new WorkflowError(404, "Request not found.");
    return record;
  }

  private authorize(record: RequestRecord, purpose: Purpose, tokenHash: string) {
    const expires = purpose === "verify" ? record.verifyExpires : record.reviewExpires;
    const expected = purpose === "verify" ? record.verifyHash : record.reviewHash;
    if (expires <= this.now() || !equal(expected, tokenHash)) throw new WorkflowError(403, "This link is invalid or expired.");
  }

  async exchange(id: string, purpose: Purpose, token: string) {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) throw new WorkflowError(403, "This link is invalid or expired.");
    const record = await this.get(id), tokenHash = digest(token);
    this.authorize(record, purpose, tokenHash);
    return { id, purpose, tokenHash, exp: Math.min(this.now() + 15 * 60_000, purpose === "verify" ? record.verifyExpires : record.reviewExpires) };
  }

  async details(session: ReviewSession) {
    const record = await this.get(session.id);
    this.authorize(record, session.purpose, session.tokenHash);
    return { id: record.id, event: record.event, status: record.status, publication: record.publication, purpose: session.purpose, csrf: session.csrf, decision: record.decision, reviewers: session.purpose === "review" ? (record.reviewRecipients ?? this.reviewers()).map(({ id, name }) => ({ id, name })) : [] };
  }

  async decide(session: ReviewSession, decision: "verify" | "approve" | "reject", reason: string, acknowledgment?: ReviewAcknowledgment) {
    if ((session.purpose === "verify") !== (decision === "verify")) throw new WorkflowError(403, "This link cannot perform that action.");
    if (reason.length > 1000) throw new WorkflowError(400, "Review note is too long.");
    return this.store.transaction(async tx => {
      const record = await tx.get<RequestRecord>(this.path(session.id));
      if (!record) throw new WorkflowError(404, "Request not found.");
      this.authorize(record, session.purpose, session.tokenHash);
      const target = decision === "verify" ? "Pending" : decision === "approve" ? "Approved" : "Rejected";
      if (record.status === target) return { id: record.id, status: record.status, decision: record.decision };
      const expected = decision === "verify" ? "Awaiting verification" : "Pending";
      if (record.status !== expected) throw new WorkflowError(409, "This request has already been handled.");
      if (decision !== "verify") {
        const reviewer = (record.reviewRecipients ?? this.reviewers()).find(item => item.id === acknowledgment?.reviewerId);
        const typed = acknowledgment?.acknowledgment;
        const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();
        if (!reviewer || typeof typed !== "string" || typed.length > 120 || normalize(typed) !== normalize(reviewer.name)) throw new WorkflowError(400, "Select your reviewer name and type that full name to confirm your decision.");
        record.decision = { reviewerId: reviewer.id, reviewerName: reviewer.name, acknowledgment: typed.trim(), at: this.now(), action: decision === "approve" ? "Approved" : "Rejected", attribution: "self-declared" };
      }
      record.status = target;
      if (decision === "approve") record.publication = { status: "queued" };
      if (decision === "verify") record.reviewExpires = this.now() + day;
      record.audit.push({ at: this.now(), action: target, actor: decision === "verify" ? record.event.email : `self-declared reviewer: ${record.decision!.reviewerName} (${record.decision!.reviewerId})`, reason });
      record.revision++;
      tx.set(this.path(record.id), record);
      return { id: record.id, status: record.status, decision: record.decision };
    });
  }

  /** Operator-only repair after checking the mailbox; invalidates every old link/session. */
  async reissue(id: string, purpose: Purpose) {
    await this.store.transaction(async tx => {
      const record = await tx.get<RequestRecord>(this.path(id));
      if (!record) throw new WorkflowError(404, "Request not found.");
      if (record.status !== (purpose === "verify" ? "Awaiting verification" : "Pending")) throw new WorkflowError(409, "This request cannot be reissued.");
      if (record.syncLease && record.syncLease.until > this.now()) throw new WorkflowError(409, "Delivery is in progress; try again later.");
      const nonce = randomBytes(32).toString("base64url");
      if (purpose === "verify") {
        record.verifyNonce = nonce;
        record.verifyHash = digest(opaqueToken(this.options.secret, id, purpose, nonce));
        record.verifyExpires = this.now() + day;
      } else {
        record.reviewNonce = nonce;
        record.reviewHash = digest(opaqueToken(this.options.secret, id, purpose, nonce));
        record.reviewExpires = this.now() + day;
      }
      if (purpose === "review") record.reviewRecipients = (record.reviewRecipients ?? this.reviewers()).map(({ id, name, email }) => ({ id, name, email, state: "queued" }));
      record.mail[purpose] = "queued";
      delete record.mailIds[purpose];
      record.audit.push({ at: this.now(), action: `Reissued ${purpose} link`, actor: "local operator" });
      record.revision++;
      tx.set(this.path(id), record);
    });
  }

  /** Repeatable sheet write + guarded email outbox. Ambiguous sends never auto-retry. */
  async deliver(id: string, remaining = 3) {
    const leaseId = randomUUID();
    const snapshot = await this.store.transaction(async tx => {
      const record = await tx.get<RequestRecord>(this.path(id));
      if (!record || (record.syncLease && record.syncLease.until > this.now())) return undefined;
      record.syncLease = { id: leaseId, until: this.now() + 300_000 };
      tx.set(this.path(id), record);
      return record;
    });
    if (!snapshot) return;
    try {
      await (async () => {
        // Always write the latest snapshot, even after a mail-only retry.
        await this.effects.writeSheet(snapshot);
        await this.store.transaction(async tx => {
          const record = await tx.get<RequestRecord>(this.path(id));
          if (!record || record.syncLease?.id !== leaseId) return;
          record.syncedRevision = snapshot.revision;
          tx.set(this.path(id), record);
        });
        if (snapshot.status === "Approved" && snapshot.publication?.status === "queued") {
          if (!this.effects.publish) throw new Error("Event publication is not configured.");
          const eventId = await this.effects.publish(snapshot);
          await this.store.transaction(async tx => {
            const record = await tx.get<RequestRecord>(this.path(id));
            if (!record || record.syncLease?.id !== leaseId) return;
            record.publication = { status: "published", eventId };
            record.audit.push({ at: this.now(), action: "Public event saved to PublishedEvents", actor: "publisher" });
            record.revision++;
            tx.set(this.path(id), record);
          });
          snapshot.publication = { status: "published", eventId };
        }
        if (this.effects.notifyUser && snapshot.decisionNotification !== "sent") {
          if (snapshot.status === "Approved" && snapshot.publication?.status === "published") {
            try {
              await this.effects.notifyUser(snapshot, "event_approved");
              await this.store.transaction(async tx => {
                const record = await tx.get<RequestRecord>(this.path(id));
                if (!record || record.syncLease?.id !== leaseId) return;
                record.decisionNotification = "sent";
                record.audit.push({ at: this.now(), action: "Approval notification sent to submitter", actor: "notifier" });
                record.revision++;
                tx.set(this.path(id), record);
              });
            } catch (err) {
              console.error("[Workflow] Failed to send user approval email:", err instanceof Error ? err.message : err);
            }
          } else if (snapshot.status === "Rejected") {
            try {
              await this.effects.notifyUser(snapshot, "event_rejected");
              await this.store.transaction(async tx => {
                const record = await tx.get<RequestRecord>(this.path(id));
                if (!record || record.syncLease?.id !== leaseId) return;
                record.decisionNotification = "sent";
                record.audit.push({ at: this.now(), action: "Rejection notification sent to submitter", actor: "notifier" });
                record.revision++;
                tx.set(this.path(id), record);
              });
            } catch (err) {
              console.error("[Workflow] Failed to send user rejection email:", err instanceof Error ? err.message : err);
            }
          }
        }
        const purpose: Purpose | undefined = snapshot.status === "Awaiting verification" ? "verify" : snapshot.status === "Pending" ? "review" : undefined;

        if (!purpose) return;
        if (purpose === "review" && snapshot.reviewRecipients) {
          const token = opaqueToken(this.options.secret, id, purpose, snapshot.reviewNonce);
          const url = `${this.options.origin}/events/review#${new URLSearchParams({ id, purpose, token })}`;
          // Each recipient has an independent outbox; all receive the exact same URL.
          const outcomes = await Promise.allSettled(snapshot.reviewRecipients.map(async recipient => {
            const sendRecord = await this.store.transaction(async tx => {
              const record = await tx.get<RequestRecord>(this.path(id));
              const delivery = record?.reviewRecipients?.find(item => item.id === recipient.id);
              if (!record || record.syncLease?.id !== leaseId || record.status !== "Pending" || record.reviewExpires <= this.now() || delivery?.state !== "queued") return;
              delivery.state = "sending";
              record.mail.review = "sending";
              tx.set(this.path(id), record);
              return record;
            });
            if (!sendRecord) return;
            let messageId: string | undefined;
            try { messageId = await this.effects.send(sendRecord, purpose, url, recipient.email); } catch { /* Ambiguous SMTP result: operator checks before retrying. */ }
            await this.store.transaction(async tx => {
              const record = await tx.get<RequestRecord>(this.path(id));
              const delivery = record?.reviewRecipients?.find(item => item.id === recipient.id);
              if (!record || record.syncLease?.id !== leaseId || !delivery) return;
              delivery.state = messageId ? "sent" : "unknown";
              if (messageId) delivery.messageId = messageId;
              record.mail.review = record.reviewRecipients!.every(item => item.state === "sent") ? "sent" : record.reviewRecipients!.some(item => item.state === "unknown") ? "unknown" : "sending";
              record.revision++;
              tx.set(this.path(id), record);
            });
          }));
          const failure = outcomes.find(outcome => outcome.status === "rejected");
          if (failure?.status === "rejected") throw failure.reason;
          return;
        }
        // Historical records retain their original single-recipient delivery state.
        const sendRecord = await this.store.transaction(async tx => {
          const record = await tx.get<RequestRecord>(this.path(id));
          if (!record || record.syncLease?.id !== leaseId || record.status !== snapshot.status || record.mail[purpose] !== "queued") return undefined;
          if ((purpose === "verify" ? record.verifyExpires : record.reviewExpires) <= this.now()) return undefined;
          record.mail[purpose] = "sending";
          tx.set(this.path(id), record);
          return record;
        });
        if (!sendRecord) return;
        const nonce = purpose === "verify" ? sendRecord.verifyNonce : sendRecord.reviewNonce;
        const token = opaqueToken(this.options.secret, id, purpose, nonce);
        const fragment = new URLSearchParams({ id, purpose, token });
        let messageId: string | undefined;
        try { messageId = await this.effects.send(sendRecord, purpose, `${this.options.origin}/events/review#${fragment}`); } catch { /* Unknown delivery; do not send again automatically. */ }
        await this.store.transaction(async tx => {
          const record = await tx.get<RequestRecord>(this.path(id));
          if (!record || record.syncLease?.id !== leaseId) return;
          record.mail[purpose] = messageId ? "sent" : "unknown";
          if (messageId) record.mailIds[purpose] = messageId;
          record.revision++;
          tx.set(this.path(id), record);
        });
      })();
    } finally {
      await this.store.transaction(async tx => {
        const record = await tx.get<RequestRecord>(this.path(id));
        if (!record || record.syncLease?.id !== leaseId) return;
        delete record.syncLease;
        tx.set(this.path(id), record);
      });
    }
    const latest = await this.get(id);
    if (remaining > 0 && latest.syncedRevision < latest.revision) await this.deliver(id, remaining - 1);
  }
}
