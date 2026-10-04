import { WorkflowError, type EventConfig, type Reviewer } from "@/lib/events/types";

export function requiredSetting(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) throw new WorkflowError(503, "Event integrations are not configured yet.");
  return value;
}

export function serviceAccountConfig() {
  const email = requiredSetting("GOOGLE_SERVICE_ACCOUNT_EMAIL");
  const key = requiredSetting("GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY").replace(/\\n/g, "\n");
  if (!/^[^\s@]+@[^\s@]+\.iam\.gserviceaccount\.com$/.test(email) ||
      !key.startsWith("-----BEGIN PRIVATE KEY-----") || !key.includes("-----END PRIVATE KEY-----")) {
    throw new WorkflowError(503, "Invalid spreadsheet service account configuration.");
  }
  return { email, key };
}

export function smtpConfig() {
  const host = requiredSetting("SMTP_HOST");
  const port = Number(requiredSetting("SMTP_PORT"));
  const secure = requiredSetting("SMTP_SECURE");
  if (!/^[a-zA-Z0-9.-]+$/.test(host) ||
      !((port === 465 && secure === "true") || (port === 587 && secure === "false"))) {
    throw new WorkflowError(503, "SMTP must use TLS on port 465 or STARTTLS on port 587.");
  }
  return {
    host,
    port,
    secure: secure === "true",
    requireTLS: true,
    auth: { user: requiredSetting("SMTP_USER"), pass: requiredSetting("SMTP_PASS") },
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 30_000,
    disableFileAccess: true,
    disableUrlAccess: true,
  };
}

export function isMailbox(value: string): boolean {
  return /^[A-Za-z0-9.!#$%&'*+/=?^_`{|}~-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(value);
}

export function reviewerConfig(): Reviewer[] {
  let value: unknown;
  try {
    value = process.env.EVENT_REVIEWERS ? JSON.parse(process.env.EVENT_REVIEWERS) : [{
      id: "primary", name: process.env.EVENT_REVIEWER_NAME?.trim() || "Primary reviewer",
      email: requiredSetting("EVENT_REVIEWER_EMAIL"),
    }];
  } catch { throw new WorkflowError(503, "Invalid reviewer configuration."); }
  if (!Array.isArray(value) || value.length < 1 || value.length > 4) throw new WorkflowError(503, "Configure one to four reviewers.");
  const reviewers = value.map((item: unknown) => {
    if (!item || typeof item !== "object" || !("id" in item) || !("name" in item) || !("email" in item) ||
        typeof item.id !== "string" || !/^[a-z0-9-]{1,40}$/.test(item.id) ||
        typeof item.name !== "string" || !item.name.trim() || item.name.length > 120 || /[\u0000-\u001f]/.test(item.name) ||
        typeof item.email !== "string" || !isMailbox(item.email)) throw new WorkflowError(503, "Invalid reviewer configuration.");
    return { id: item.id, name: item.name.trim().replace(/\s+/g, " "), email: item.email.toLowerCase() };
  });
  if (new Set(reviewers.map(item => item.id)).size !== reviewers.length || new Set(reviewers.map(item => item.email)).size !== reviewers.length) throw new WorkflowError(503, "Reviewer IDs and email addresses must be unique.");
  return reviewers;
}

export function eventConfig(): EventConfig {
  if (process.env.EVENT_REQUESTS_ENABLED !== "true") {
    throw new WorkflowError(503, "Event submissions are not open yet.");
  }

  let origin: URL;
  try {
    origin = new URL(requiredSetting("EVENT_APP_ORIGIN"));
  } catch {
    throw new WorkflowError(503, "Invalid event service origin.");
  }
  const local = origin.protocol === "http:" && ["localhost", "127.0.0.1"].includes(origin.hostname);
  if ((!local && origin.protocol !== "https:") || origin.username || origin.password ||
      origin.pathname !== "/" || origin.search || origin.hash) {
    throw new WorkflowError(503, "Invalid event service origin.");
  }

  const organization = process.env.EVENT_ORGANIZATION_NAME?.trim() || "SoIT";
  if (organization.length > 100 || /[\r\n\u0000-\u001f]/.test(organization)) {
    throw new WorkflowError(503, "Invalid event organization name.");
  }
  const secret = requiredSetting("EVENT_TOKEN_SECRET");
  const sheet = requiredSetting("EVENT_SPREADSHEET_ID");
  const from = requiredSetting("SMTP_FROM");
  const reviewers = reviewerConfig();
  const reviewer = reviewers[0]!.email;
  if (Buffer.byteLength(secret) < 32 || !/^[a-zA-Z0-9_-]+$/.test(sheet) ||
      !isMailbox(from) || !isMailbox(reviewer)) {
    throw new WorkflowError(503, "Invalid event service configuration.");
  }

  if (!local && process.env.EVENT_SINGLE_WRITER_CONFIRMED !== "true") {
    throw new WorkflowError(503, "Event submissions are temporarily unavailable.");
  }
  const limit = (name: string, fallback: number) => {
    const value = Number(process.env[name] ?? fallback);
    if (!Number.isSafeInteger(value) || value < 1 || value > 10000) {
      throw new WorkflowError(503, "Invalid event request limit.");
    }
    return value;
  };
  const limits = {
    emailPerDay: limit("EVENT_EMAIL_DAILY_LIMIT", 3),
    ipPerHour: limit("EVENT_IP_HOURLY_LIMIT", 10),
    totalPerDay: limit("EVENT_DAILY_LIMIT", 25),
  };
  serviceAccountConfig();
  smtpConfig();

  const prototypeEmails = process.env.EVENT_PROTOTYPE_EMAILS?.trim() ?? "*";
  const allowed = prototypeEmails === "*" || prototypeEmails === ""
    ? ["*"]
    : prototypeEmails.split(",").map(email => email.trim().toLowerCase()).filter(Boolean);
  const requireVerification = process.env.EVENT_REQUIRE_VERIFICATION === "true";
  return { origin: origin.origin, local, secret, sheet, from, reviewer, reviewers, allowed, requireVerification, limits };
}
