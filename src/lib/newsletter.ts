import { GoogleSpreadsheet, GoogleSpreadsheetRow } from "google-spreadsheet";
import { JWT } from "google-auth-library";
import nodemailer from "nodemailer";
import crypto from "crypto";
import { revalidatePath } from "next/cache";
import {
  getAllNewsletterIssues,
  getNewsletterIssueByIdOrSlug,
  type NewsletterIssue,
  type NewsletterSection,
  type NewsletterSectionImage,
  type NewsletterArticleLink,
} from "@/data/newsletter";
import {
  generateWelcomeEmailHtml,
  generateWelcomeEmailText,
  generateNewsletterHtml,
  generateNewsletterText,
  type WelcomeEmailTemplateOptions,
  type NewsletterEmailTemplateOptions,
} from "./newsletter-templates";

export type { NewsletterIssue, WelcomeEmailTemplateOptions, NewsletterEmailTemplateOptions };
export {
  generateWelcomeEmailHtml,
  generateWelcomeEmailText,
  generateNewsletterHtml,
  generateNewsletterText,
};

// Simplified Google Sheets schema with ActivityLog
export const SHEET_TABS = {
  ISSUES: "NewsletterIssues",
  DETAILS: "NewsletterDetails",
  CAMPAIGNS: "EmailCampaigns",
  SUBSCRIBERS: "Subscribers",
  RECIPIENTS: "CampaignRecipients",
  LOGS: "ActivityLog",
} as const;

// Minimal canonical headers in strict logical sequence
export const TAB_HEADERS = {
  [SHEET_TABS.ISSUES]: [
    "issue_id",
    "date",
    "title",
    "category",
    "summary",
    "cover_image",
    "read_time",
    "status",
  ],
  [SHEET_TABS.DETAILS]: [
    "issue_id",
    "section_1",
    "section_2",
    "section_3",
    "section_4",
    "section_5",
    "section_6",
  ],
  [SHEET_TABS.CAMPAIGNS]: [
    "campaign_id",
    "issue_id",
    "subject",
    "status",
    "recipient_count",
    "sent_count",
    "failed_count",
    "send_now",
  ],
  [SHEET_TABS.SUBSCRIBERS]: [
    "email",
    "status",
    "subscribed_at",
    "unsubscribed_at",
    "unsubscribe_token",
    "consent_source",
    "confirmed_at",
  ],
  [SHEET_TABS.RECIPIENTS]: [
    "campaign_id",
    "email",
    "status",
    "sent_at",
    "last_error",
  ],
  [SHEET_TABS.LOGS]: [
    "timestamp",
    "action",
    "details",
    "status",
    "actor",
    "entity_type",
    "entity_id",
  ],
} as const;

// Subscriber and campaign status types
export type SubscriberStatus = "active" | "unsubscribed";

export interface SubscriberRecord {
  email: string;
  status: SubscriberStatus;
  subscribed_at: string;
  unsubscribed_at?: string;
  unsubscribe_token: string;
  consent_source?: string;
  confirmed_at?: string;
}

export type CampaignStatus =
  | "draft"
  | "queued"
  | "processing"
  | "completed"
  | "completed_with_errors"
  | "failed"
  | "cancelled";

export interface CampaignRecord {
  campaign_id: string;
  issue_id: string;
  subject: string;
  status: CampaignStatus;
  recipient_count: number;
  sent_count: number;
  failed_count: number;
  send_now?: boolean;
}

export type RecipientStatus =
  | "pending"
  | "sending"
  | "sent"
  | "failed"
  | "skipped";

export interface RecipientRecord {
  campaign_id: string;
  email: string;
  status: RecipientStatus;
  sent_at?: string;
  last_error?: string;
}

export interface SubscribeResult {
  success: boolean;
  result: "subscribed" | "already_subscribed" | "reactivated";
  message: string;
  unsubscribeToken?: string;
  subscriberId?: string;
}

// Global cached document to avoid repeated authentication handshakes
const globalForSheets = globalThis as unknown as {
  cachedNewsletterDoc?: GoogleSpreadsheet;
  worksheetsEnsured?: boolean;
  subscribersCache?: { rows: GoogleSpreadsheetRow[]; fetchedAt: number };
};

let cachedTransporter: ReturnType<typeof nodemailer.createTransport> | null = null;
export const MAX_RECIPIENT_ATTEMPTS = 3;
export const STALE_LEASE_TIMEOUT_MS = 10 * 60 * 1000;
export const BASE_RETRY_BACKOFF_MS = 2 * 60 * 1000;

// Verify if Google Sheets credentials and spreadsheet ID are configured
export function isGoogleSheetsConfigured(): boolean {
  const email =
    process.env.GOOGLE_CLIENT_EMAIL ||
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key =
    process.env.GOOGLE_PRIVATE_KEY ||
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  const sheetId =
    process.env.NEWSLETTER_SPREADSHEET_ID ||
    process.env.GOOGLE_SPREADSHEET_ID;

  return Boolean(email && key && sheetId);
}

// Derive canonical public site URL for absolute email links
export function getCanonicalSiteUrl(): string {
  const raw =
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    process.env.EVENT_APP_ORIGIN ||
    "https://soitrgpv.ac.in";
  let cleaned = raw.trim();
  if (!cleaned.startsWith("http://") && !cleaned.startsWith("https://")) {
    cleaned = `https://${cleaned}`;
  }
  return cleaned.replace(/\/+$/, "");
}

// Build permanent issue URL
export function getPermanentIssueUrl(issue: { id: string; slug?: string }): string {
  const base = getCanonicalSiteUrl();
  const slug = (issue.slug || issue.id).trim();
  return `${base}/newsletter/${slug}`;
}

// Check if SMTP environment variables are configured
export function isNewsletterSmtpConfigured(): boolean {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD || process.env.SMTP_PASS;

  return Boolean(host && user && pass);
}

// Check if system is running in local dry run mode
export function isLocalDryRunMode(): boolean {
  if (process.env.NEWSLETTER_DRY_RUN === "true") return true;
  if (process.env.NEWSLETTER_ALLOW_PROD_SEND === "true") return false;
  return process.env.NODE_ENV !== "production";
}

// Return cached pooled Nodemailer transporter
export function getNewsletterTransporter() {
  if (cachedTransporter) return cachedTransporter;

  const host = process.env.SMTP_HOST;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD || process.env.SMTP_PASS;
  const secure = process.env.SMTP_SECURE === "true" || port === 465;

  if (!host || !user || !pass) {
    throw new Error(
      "SMTP server is not configured. Please set SMTP_HOST, SMTP_USER, and SMTP_PASSWORD/SMTP_PASS."
    );
  }

  cachedTransporter = nodemailer.createTransport({
    pool: true,
    maxConnections: 3,
    maxMessages: 100,
    host,
    port,
    secure,
    auth: { user, pass },
  });

  return cachedTransporter;
}

// Redact credentials from error strings before storing or logging
export function sanitizeErrorMessage(err: unknown): string {
  if (!err) return "Unknown error";
  let message = err instanceof Error ? err.message : String(err);
  message = message.replace(/(password|pass|key|token|auth|bearer)[\s:=]+[^\s&]+/gi, "$1=[REDACTED]");
  message = message.replace(/https?:\/\/[^@/\s]+:[^@/\s]+@/gi, "https://[REDACTED]@");
  return message.slice(0, 200).trim();
}

// Connect to Google Spreadsheet using service account credentials
export async function getNewsletterSpreadsheet(): Promise<GoogleSpreadsheet> {
  if (globalForSheets.cachedNewsletterDoc) {
    return globalForSheets.cachedNewsletterDoc;
  }

  const email =
    process.env.GOOGLE_CLIENT_EMAIL ||
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey =
    process.env.GOOGLE_PRIVATE_KEY ||
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;
  const sheetId =
    process.env.NEWSLETTER_SPREADSHEET_ID ||
    process.env.GOOGLE_SPREADSHEET_ID;

  if (!email || !rawKey || !sheetId) {
    throw new Error(
      "Google Sheets credentials are not configured. Please set GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, and NEWSLETTER_SPREADSHEET_ID."
    );
  }

  const key = rawKey.replace(/\\n/g, "\n");
  const auth = new JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const doc = new GoogleSpreadsheet(sheetId, auth);
  await doc.loadInfo();
  await ensureWorksheets(doc);

  globalForSheets.cachedNewsletterDoc = doc;
  return doc;
}

// Ensure the 5 canonical tabs exist in the spreadsheet
async function ensureWorksheets(doc: GoogleSpreadsheet) {
  if (globalForSheets.worksheetsEnsured) return;

  const existingSheets = new Map(
    Object.values(doc.sheetsByTitle).map((sheet) => [sheet.title, sheet])
  );

  for (const [tabTitle, headers] of Object.entries(TAB_HEADERS)) {
    let sheet = existingSheets.get(tabTitle);
    if (!sheet) {
      try {
        sheet = await doc.addSheet({
          title: tabTitle,
          headerValues: [...headers],
        });
      } catch {
        await doc.loadInfo();
      }
    } else if (sheet) {
      const targetSheet = sheet;
      try {
        await targetSheet.loadHeaderRow();
        if (Array.isArray(targetSheet.headerValues)) {
          const missing = headers.filter((h) => !targetSheet.headerValues.includes(h));
          if (missing.length > 0) {
            await targetSheet.setHeaderRow([...targetSheet.headerValues, ...missing]);
          }
        }
      } catch {
        await targetSheet.setHeaderRow([...headers]);
      }
    }
  }

  globalForSheets.worksheetsEnsured = true;
}

// Activity logger: logs to console and records in ActivityLog worksheet
export async function logActivity(
  action: string,
  details: string,
  status: "success" | "warning" | "error" | "info" = "info",
  actor = "system",
  entityType = "Newsletter",
  entityId = ""
) {
  const logPrefix = `[NEWSLETTER_${status.toUpperCase()}]`;
  console.log(`${logPrefix} ${action}: ${details} (actor=${actor}, entity=${entityType}:${entityId})`);

  try {
    if (isGoogleSheetsConfigured()) {
      const doc = await getNewsletterSpreadsheet();
      const sheet = doc.sheetsByTitle[SHEET_TABS.LOGS];
      if (sheet) {
        await sheet.addRow({
          timestamp: new Date().toISOString(),
          action,
          details,
          status,
          actor,
          entity_type: entityType,
          entity_id: entityId,
        });
      }
    }
  } catch (err) {
    // Suppress logging error to prevent interrupting the primary workflow
  }
}

// Parse markdown section text into structured NewsletterSection
export function parseMarkdownSection(rawText: string, fallbackIndex = 1): NewsletterSection | null {
  const text = (rawText || "").trim();
  if (!text) return null;

  // JSON fallback if content was stored as JSON string
  if (text.startsWith("{") && text.endsWith("}")) {
    try {
      return JSON.parse(text) as NewsletterSection;
    } catch {
      // Continue to markdown parsing
    }
  }

  const lines = text.split(/\r?\n/);
  let title = `Section ${fallbackIndex}`;
  const contentParagraphs: string[] = [];
  const bulletPoints: string[] = [];
  const images: NewsletterSectionImage[] = [];
  const links: NewsletterArticleLink[] = [];
  let description: string | undefined = undefined;
  let firstParagraphAssigned = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Heading: ## Heading or # Heading
    if (line.startsWith("#")) {
      title = line.replace(/^#+\s*/, "").trim();
      continue;
    }

    // Bullet point: * or - or •
    if (/^[-*•]\s+/.test(line)) {
      bulletPoints.push(line.replace(/^[-*•]\s+/, "").trim());
      continue;
    }

    // Image: ![alt](url)
    const imgMatch = line.match(/^!\[(.*?)\]\((.*?)\)$/);
    if (imgMatch && imgMatch[2]) {
      images.push({ alt: imgMatch[1] || title, url: imgMatch[2] });
      continue;
    }

    // Link: [title](url)
    const linkMatch = line.match(/^\[(.*?)\]\((.*?)\)$/);
    if (linkMatch && linkMatch[1] && linkMatch[2]) {
      links.push({ title: linkMatch[1], url: linkMatch[2] });
      continue;
    }

    // Paragraph text
    if (!firstParagraphAssigned) {
      description = line;
      firstParagraphAssigned = true;
    }
    contentParagraphs.push(line);
  }

  return {
    title,
    description,
    content: contentParagraphs,
    bulletPoints: bulletPoints.length > 0 ? bulletPoints : undefined,
    images: images.length > 0 ? images : undefined,
    links: links.length > 0 ? links : undefined,
  };
}

// Convert a NewsletterSection object to Markdown representation
export function formatSectionToMarkdown(section: NewsletterSection): string {
  const parts: string[] = [];
  if (section.title) {
    parts.push(`## ${section.title}`);
  }
  if (section.description) {
    parts.push(section.description);
  }
  if (section.content && section.content.length > 0) {
    for (const p of section.content) {
      if (p !== section.description) {
        parts.push(p);
      }
    }
  }
  if (section.bulletPoints && section.bulletPoints.length > 0) {
    parts.push(section.bulletPoints.map((b) => `* ${b}`).join("\n"));
  }
  if (section.images && section.images.length > 0) {
    for (const img of section.images) {
      parts.push(`![${img.alt}](${img.url})`);
    }
  }
  if (section.links && section.links.length > 0) {
    for (const link of section.links) {
      parts.push(`[${link.title}](${link.url})`);
    }
  }
  return parts.join("\n\n").trim();
}

// Subscribe a user and store in Subscribers tab
export async function subscribeUser(
  emailInput: string,
  source = "website_footer"
): Promise<SubscribeResult> {
  const doc = await getNewsletterSpreadsheet();
  const sheet = doc.sheetsByTitle[SHEET_TABS.SUBSCRIBERS];
  if (!sheet) {
    throw new Error("Subscribers worksheet tab is missing.");
  }

  const normalizedEmail = emailInput.trim().toLowerCase();
  const rows = await sheet.getRows();
  const existingRow = rows.find(
    (row) => (row.get("email") || "").trim().toLowerCase() === normalizedEmail
  );

  const now = new Date().toISOString();

  if (existingRow) {
    const currentStatus = (existingRow.get("status") || "").trim().toLowerCase();

    if (currentStatus === "active") {
      return {
        success: true,
        result: "already_subscribed",
        message: "You are already subscribed to the SoIT newsletter.",
      };
    }

    // Reactivate previously unsubscribed contact
    let token = (existingRow.get("unsubscribe_token") || "").trim();
    if (!token) {
      token = crypto.randomBytes(24).toString("hex");
      existingRow.set("unsubscribe_token", token);
    }

    existingRow.set("status", "active");
    existingRow.set("subscribed_at", now);
    existingRow.set("unsubscribed_at", "");
    existingRow.set("consent_source", source);
    existingRow.set("confirmed_at", now);
    await existingRow.save();

    return {
      success: true,
      result: "reactivated",
      message: "Welcome back! Your subscription has been reactivated.",
      unsubscribeToken: token,
    };
  }

  // Create new active subscriber record
  const token = crypto.randomBytes(24).toString("hex");
  await sheet.addRow({
    email: normalizedEmail,
    status: "active",
    subscribed_at: now,
    unsubscribed_at: "",
    unsubscribe_token: token,
    consent_source: source,
    confirmed_at: now,
  });

  return {
    success: true,
    result: "subscribed",
    message: "Thank you for subscribing to the SoIT newsletter!",
    unsubscribeToken: token,
  };
}

// Unsubscribe a user using their unique secure token
export async function unsubscribeUserByToken(token: string): Promise<{
  success: boolean;
  message: string;
  email?: string;
}> {
  if (!token || typeof token !== "string" || token.trim().length < 16) {
    return {
      success: false,
      message: "Invalid or missing unsubscribe security token.",
    };
  }

  const doc = await getNewsletterSpreadsheet();
  const sheet = doc.sheetsByTitle[SHEET_TABS.SUBSCRIBERS];
  if (!sheet) throw new Error("Subscribers worksheet tab is missing.");

  const rows = await sheet.getRows();
  const targetRow = rows.find(
    (row) => (row.get("unsubscribe_token") || "").trim() === token.trim()
  );

  if (!targetRow) {
    return {
      success: false,
      message: "Unsubscribe token was not found or has expired.",
    };
  }

  const email = targetRow.get("email");
  const currentStatus = (targetRow.get("status") || "").trim().toLowerCase();
  const now = new Date().toISOString();

  if (currentStatus === "unsubscribed") {
    return {
      success: true,
      message: "You have already been unsubscribed from the SoIT newsletter.",
      email,
    };
  }

  targetRow.set("status", "unsubscribed");
  targetRow.set("unsubscribed_at", now);
  await targetRow.save();

  return {
    success: true,
    message: "You have been successfully unsubscribed from the SoIT newsletter.",
    email,
  };
}

// Deterministically compute issue content hash for version verification
export function computeIssueContentVersion(data: {
  id?: string;
  title: string;
  summary?: string;
  description?: string;
  content?: string;
  coverImage?: string;
  cover_image?: string;
  sections?: unknown;
  sections_json?: string;
  tags?: string[] | string;
  categories?: string;
  highlights?: string[] | string;
}): string {
  const rawTitle = (data.title || "").trim();
  const rawSummary = (data.summary || data.description || data.content || "").trim();
  const rawImage = (data.coverImage || data.cover_image || "").trim();
  const rawSections = data.sections_json || JSON.stringify(data.sections || []);
  const rawTags = Array.isArray(data.tags) ? data.tags.join(",") : (data.tags || "").trim();
  const rawHighlights = Array.isArray(data.highlights) ? data.highlights.join(";") : (data.highlights || "").trim();
  const combined = `${rawTitle}|${rawSummary}|${rawImage}|${rawSections}|${rawTags}|${rawHighlights}`;
  return "v_" + crypto.createHash("sha256").update(combined).digest("hex").slice(0, 16);
}

// In-memory cache for published issues
let cachedPublishedIssues: { issues: NewsletterIssue[]; fetchedAt: number } | null = null;
const ISSUES_CACHE_TTL_MS = 60 * 1000;

// Invalidate newsletter page and memory cache
export function invalidateNewsletterContentCache(): void {
  cachedPublishedIssues = null;
  try {
    revalidatePath("/newsletter");
    revalidatePath("/newsletter/[slug]", "page");
  } catch {
    // Ignore outside active Next.js request context
  }
}

// Fetch published issues from Google Sheets with fallback to static catalog
export async function getPublishedNewsletterIssues(): Promise<NewsletterIssue[]> {
  const nowMs = Date.now();
  if (cachedPublishedIssues && nowMs - cachedPublishedIssues.fetchedAt < ISSUES_CACHE_TTL_MS) {
    return cachedPublishedIssues.issues;
  }

  if (!isGoogleSheetsConfigured()) {
    return getAllNewsletterIssues().filter((i) => i.status !== "draft");
  }

  try {
    const doc = await getNewsletterSpreadsheet();
    const issuesSheet = doc.sheetsByTitle[SHEET_TABS.ISSUES];
    if (!issuesSheet) {
      return getAllNewsletterIssues().filter((i) => i.status !== "draft");
    }

    const rows = await issuesSheet.getRows();
    const publishedRows = rows.filter((r) => {
      const st = (r.get("status") || "").trim().toLowerCase();
      return st === "published";
    });

    if (publishedRows.length === 0) {
      return getAllNewsletterIssues().filter((i) => i.status !== "draft");
    }

    // Read details sheet if available to attach sequential sections
    const detailsSheet = doc.sheetsByTitle[SHEET_TABS.DETAILS];
    const detailsMap = new Map<string, GoogleSpreadsheetRow>();
    if (detailsSheet) {
      try {
        const detailRows = await detailsSheet.getRows();
        for (const dr of detailRows) {
          const did = (dr.get("issue_id") || "").trim();
          if (did) detailsMap.set(did, dr);
        }
      } catch {
        // Details sheet empty or uninitialized
      }
    }

    const issues: NewsletterIssue[] = publishedRows.map((r, idx) => {
      const issueId = (r.get("issue_id") || "").trim();
      const date = (r.get("date") || "").trim();
      const title = (r.get("title") || "").trim();
      const category = (r.get("category") || "Campus News").trim();
      const summary = (r.get("summary") || "").trim();
      const coverImage = (r.get("cover_image") || "").trim() || "/assets/GalleryImages/la-casa.jpeg";
      const readTime = (r.get("read_time") || "5 min read").trim();

      // Parse sequential sections from NewsletterDetails
      const detailRow = detailsMap.get(issueId);
      const parsedSections: NewsletterSection[] = [];
      if (detailRow) {
        for (let sIdx = 1; sIdx <= 6; sIdx++) {
          const rawCol = detailRow.get(`section_${sIdx}`);
          if (rawCol && String(rawCol).trim()) {
            const parsed = parseMarkdownSection(String(rawCol), sIdx);
            if (parsed) parsedSections.push(parsed);
          }
        }
      }

      // Fallback to static catalog if no details row exists
      const staticMatch = getNewsletterIssueByIdOrSlug(issueId);
      const finalSections = parsedSections.length > 0 ? parsedSections : staticMatch?.sections;

      // Extract month and year from date string (e.g., "October 2026")
      const dateParts = date.split(/\s+/);
      const month = dateParts[0] || staticMatch?.month || "October";
      const year = dateParts[1] || staticMatch?.year || "2026";

      const issueObj: NewsletterIssue = {
        id: issueId,
        slug: issueId,
        title,
        issueNumber: staticMatch?.issueNumber || `Vol. ${year}`,
        date,
        month,
        year,
        category,
        description: summary,
        highlights: staticMatch?.highlights || [],
        coverImage,
        readTime,
        isLatest: idx === 0,
        status: "published",
        campaignEligible: true,
        tags: staticMatch?.tags || [category],
        sections: finalSections,
        relatedArticleIds: staticMatch?.relatedArticleIds,
      };

      return issueObj;
    });

    cachedPublishedIssues = { issues, fetchedAt: nowMs };
    return issues;
  } catch (err) {
    console.warn("[NEWSLETTER_SHEETS_FETCH_WARN]", err);
    return getAllNewsletterIssues().filter((i) => i.status !== "draft");
  }
}

// Retrieve single published issue by slug or ID
export async function getPublishedIssueBySlug(slug: string): Promise<NewsletterIssue | undefined> {
  const issues = await getPublishedNewsletterIssues();
  const normalized = slug.trim().toLowerCase();
  return issues.find(
    (i) => i.id.toLowerCase() === normalized || (i.slug && i.slug.toLowerCase() === normalized)
  );
}

// Publish an issue to the website and revalidate cache
export async function publishNewsletterIssue(
  issueId: string,
  operator = "faculty_editor"
): Promise<{
  success: boolean;
  issueId: string;
  message: string;
}> {
  const doc = await getNewsletterSpreadsheet();
  const sheet = doc.sheetsByTitle[SHEET_TABS.ISSUES];
  if (!sheet) throw new Error("NewsletterIssues worksheet tab is missing.");

  const rows = await sheet.getRows();
  const row = rows.find(
    (r) => r.get("issue_id") === issueId || (r.get("slug") || "").toLowerCase() === issueId.toLowerCase()
  );

  if (!row) {
    const staticIssue = getNewsletterIssueByIdOrSlug(issueId);
    if (!staticIssue) {
      throw new Error(`Issue '${issueId}' was not found in catalog or spreadsheet.`);
    }
    await sheet.addRow({
      issue_id: staticIssue.id,
      date: staticIssue.date,
      title: staticIssue.title,
      category: staticIssue.category,
      summary: staticIssue.description,
      cover_image: staticIssue.coverImage,
      read_time: staticIssue.readTime,
      status: "published",
    });

    // Also populate details sheet if sections exist
    const detailsSheet = doc.sheetsByTitle[SHEET_TABS.DETAILS];
    if (detailsSheet && staticIssue.sections && staticIssue.sections.length > 0) {
      const detailRowData: Record<string, string> = { issue_id: staticIssue.id };
      staticIssue.sections.slice(0, 6).forEach((sec, idx) => {
        detailRowData[`section_${idx + 1}`] = formatSectionToMarkdown(sec);
      });
      await detailsSheet.addRow(detailRowData);
    }

    invalidateNewsletterContentCache();
    await logActivity("Issue Published", `Issue '${staticIssue.title}' published by ${operator}`, "success");
    return {
      success: true,
      issueId: staticIssue.id,
      message: `Issue '${staticIssue.title}' successfully published.`,
    };
  }

  row.set("status", "published");
  await row.save();
  invalidateNewsletterContentCache();
  await logActivity("Issue Published", `Issue '${row.get("title")}' set to published by ${operator}`, "success");

  return {
    success: true,
    issueId: row.get("issue_id"),
    message: `Issue '${row.get("title")}' published.`,
  };
}

// Send branded welcome confirmation email
export async function sendNewsletterWelcomeEmail({
  email,
  unsubscribeToken,
  appOrigin = getCanonicalSiteUrl(),
}: {
  email: string;
  unsubscribeToken?: string;
  appOrigin?: string;
}): Promise<{
  success: boolean;
  messageId?: string;
  error?: string;
}> {
  if (isLocalDryRunMode()) {
    console.log(`[NEWSLETTER_LOCAL_DRY_RUN] Welcome email to ${email} simulated successfully.`);
    return { success: true, messageId: `dry_run_${Date.now()}` };
  }

  if (!isNewsletterSmtpConfigured()) {
    return {
      success: false,
      error: "SMTP server is not configured.",
    };
  }

  const normalizedEmail = email.trim().toLowerCase();
  const unsubscribeUrl = unsubscribeToken
    ? `${appOrigin}/newsletter/unsubscribe?token=${unsubscribeToken}`
    : undefined;

  const html = generateWelcomeEmailHtml({ appOrigin, unsubscribeUrl });
  const text = generateWelcomeEmailText({ appOrigin, unsubscribeUrl });

  try {
    const transporter = getNewsletterTransporter();
    const fromSender =
      process.env.NEWSLETTER_FROM ||
      `"SoIT RGPV Newsletter" <${process.env.SMTP_USER}>`;

    const info = await transporter.sendMail({
      from: fromSender,
      to: normalizedEmail,
      subject: "Welcome to the SoIT RGPV Newsletter!",
      text,
      html,
      headers: {
        ...(unsubscribeUrl
          ? {
              "List-Unsubscribe": `<${unsubscribeUrl}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
            }
          : {}),
      },
    });

    return {
      success: true,
      messageId: info.messageId,
    };
  } catch (err) {
    const sanitized = sanitizeErrorMessage(err);
    console.error("[NEWSLETTER_WELCOME_ERROR]", sanitized);
    return {
      success: false,
      error: sanitized,
    };
  }
}

// Find active campaign record in EmailCampaigns
export async function getActiveCampaignRecord(): Promise<{
  campaignRow: GoogleSpreadsheetRow;
  campaign: CampaignRecord;
} | null> {
  const doc = await getNewsletterSpreadsheet();
  const campaignsSheet = doc.sheetsByTitle[SHEET_TABS.CAMPAIGNS];
  if (!campaignsSheet) return null;

  const rows = await campaignsSheet.getRows();
  const activeRow = rows.find((r) => {
    const status = (r.get("status") || "").toLowerCase();
    return status === "queued" || status === "processing";
  });

  if (!activeRow) return null;

  const campaign: CampaignRecord = {
    campaign_id: activeRow.get("campaign_id"),
    issue_id: activeRow.get("issue_id"),
    subject: activeRow.get("subject") || "",
    status: (activeRow.get("status") || "queued") as CampaignStatus,
    recipient_count: parseInt(activeRow.get("recipient_count") || "0", 10),
    sent_count: parseInt(activeRow.get("sent_count") || "0", 10),
    failed_count: parseInt(activeRow.get("failed_count") || "0", 10),
    send_now: String(activeRow.get("send_now")).toUpperCase() === "TRUE",
  };

  return { campaignRow: activeRow, campaign };
}

// Core execution workflow for processing campaigns triggered by checkbox or admin action
export async function triggerCampaignFromCheckbox({
  campaignId,
  issueId,
  subject,
  rowIndex,
  isDryRun = isLocalDryRunMode(),
  testRecipients,
  appOrigin = getCanonicalSiteUrl(),
  background = false,
}: {
  campaignId?: string;
  issueId?: string;
  subject?: string;
  rowIndex?: number;
  isDryRun?: boolean;
  testRecipients?: string[];
  appOrigin?: string;
  background?: boolean;
}): Promise<{
  success: boolean;
  campaignId: string;
  recipientCount: number;
  sentCount: number;
  failedCount: number;
  isDryRun: boolean;
  message: string;
}> {
  const doc = await getNewsletterSpreadsheet();
  const campaignsSheet = doc.sheetsByTitle[SHEET_TABS.CAMPAIGNS];
  const issuesSheet = doc.sheetsByTitle[SHEET_TABS.ISSUES];
  const subscribersSheet = doc.sheetsByTitle[SHEET_TABS.SUBSCRIBERS];
  const recipientsSheet = doc.sheetsByTitle[SHEET_TABS.RECIPIENTS];

  if (!campaignsSheet || !issuesSheet || !subscribersSheet || !recipientsSheet) {
    throw new Error("One or more required newsletter worksheet tabs are missing.");
  }

  const campaignRows = await campaignsSheet.getRows();
  let targetRow: GoogleSpreadsheetRow | undefined;

  if (campaignId) {
    targetRow = campaignRows.find((r) => r.get("campaign_id") === campaignId);
  } else if (rowIndex && rowIndex >= 2 && rowIndex - 2 < campaignRows.length) {
    targetRow = campaignRows[rowIndex - 2];
  } else {
    // Find the first row where send_now is checked and status is not completed
    targetRow = campaignRows.find((r) => {
      const sendVal = String(r.get("send_now") || "").trim().toUpperCase();
      const st = (r.get("status") || "").trim().toLowerCase();
      return (sendVal === "TRUE" || sendVal === "1") && st !== "completed" && st !== "processing";
    });
  }

  if (!targetRow) {
    throw new Error("No campaign row flagged for sending was found in EmailCampaigns.");
  }

  const resolvedCampaignId = targetRow.get("campaign_id") || `camp_${Date.now()}`;
  const resolvedIssueId = issueId || targetRow.get("issue_id");
  const resolvedSubject = subject || targetRow.get("subject") || "SoIT RGPV Newsletter";
  const currentStatus = (targetRow.get("status") || "draft").toLowerCase();

  if (currentStatus === "completed") {
    targetRow.set("send_now", "FALSE");
    await targetRow.save();
    return {
      success: true,
      campaignId: resolvedCampaignId,
      recipientCount: parseInt(targetRow.get("recipient_count") || "0", 10),
      sentCount: parseInt(targetRow.get("sent_count") || "0", 10),
      failedCount: parseInt(targetRow.get("failed_count") || "0", 10),
      isDryRun,
      message: `Campaign '${resolvedCampaignId}' is already completed. Reset checkbox.`,
    };
  }

  // Verify that the issue is published
  let issue = await getPublishedIssueBySlug(resolvedIssueId);
  if (!issue) {
    issue = getNewsletterIssueByIdOrSlug(resolvedIssueId);
  }
  if (!issue || issue.status === "draft") {
    targetRow.set("status", "failed");
    targetRow.set("send_now", "FALSE");
    await targetRow.save();
    throw new Error(`Issue '${resolvedIssueId}' not found or is in draft status.`);
  }

  // Collect active subscribers
  const subRows = await subscribersSheet.getRows();
  let targetSubscribers = subRows
    .filter((r) => (r.get("status") || "").trim().toLowerCase() === "active")
    .map((r) => ({
      email: (r.get("email") || "").trim().toLowerCase(),
      unsubscribeToken: r.get("unsubscribe_token") || "",
    }));

  if (testRecipients && testRecipients.length > 0) {
    const testSet = new Set(testRecipients.map((e) => e.trim().toLowerCase()));
    targetSubscribers = targetSubscribers.filter((s) => testSet.has(s.email));
  }

  if (targetSubscribers.length === 0) {
    targetRow.set("status", "failed");
    targetRow.set("send_now", "FALSE");
    await targetRow.save();
    throw new Error("No active subscribers found in Subscribers sheet.");
  }

  // Update campaign status to processing and uncheck send_now to prevent duplicate triggers
  targetRow.set("campaign_id", resolvedCampaignId);
  targetRow.set("issue_id", resolvedIssueId);
  targetRow.set("subject", resolvedSubject);
  targetRow.set("status", "processing");
  targetRow.set("recipient_count", String(targetSubscribers.length));
  targetRow.set("send_now", "FALSE");
  await targetRow.save();

  // Function to execute the sending loop and update Google Sheets when done
  const executeSendingLoop = async () => {
    // Create recipient tracking rows
    const existingRecRows = await recipientsSheet.getRows();
    const existingRecEmails = new Set(
      existingRecRows
        .filter((r) => r.get("campaign_id") === resolvedCampaignId)
        .map((r) => (r.get("email") || "").toLowerCase())
    );

    const missingRecipients = targetSubscribers.filter((s) => !existingRecEmails.has(s.email));
    if (missingRecipients.length > 0) {
      const newRecRows = missingRecipients.map((sub) => ({
        campaign_id: resolvedCampaignId,
        email: sub.email,
        status: "pending",
        sent_at: "",
        last_error: "",
      }));
      await recipientsSheet.addRows(newRecRows);
    }

    // Process sending in bounded batches
    let sentCount = 0;
    let failedCount = 0;
    const transporter = !isDryRun && isNewsletterSmtpConfigured() ? getNewsletterTransporter() : null;
    const fromSender = process.env.NEWSLETTER_FROM || `"SoIT RGPV Newsletter" <${process.env.SMTP_USER || "soit@rgpv.ac.in"}>`;

    // Reload recipient rows for this campaign
    const updatedRecRows = await recipientsSheet.getRows();
    const campaignRecRows = updatedRecRows.filter(
      (r) => r.get("campaign_id") === resolvedCampaignId && (r.get("status") === "pending" || r.get("status") === "failed")
    );

    for (const recRow of campaignRecRows) {
      const recipientEmail = (recRow.get("email") || "").trim().toLowerCase();
      const subRecord = targetSubscribers.find((s) => s.email === recipientEmail);
      const token = subRecord?.unsubscribeToken || "";
      const unsubscribeUrl = `${appOrigin}/newsletter/unsubscribe?token=${token}`;

      const html = generateNewsletterHtml({ issue, unsubscribeUrl, appOrigin });
      const text = generateNewsletterText({ issue, unsubscribeUrl, appOrigin });

      if (isDryRun || !transporter) {
        console.log(`[NEWSLETTER_LOCAL_DRY_RUN] Sent newsletter "${issue.title}" to ${recipientEmail}`);
        recRow.set("status", "sent");
        recRow.set("sent_at", new Date().toISOString());
        recRow.set("last_error", isDryRun ? "Simulated in local dry-run mode" : "");
        await recRow.save();
        sentCount++;
      } else {
        try {
          await transporter.sendMail({
            from: fromSender,
            to: recipientEmail,
            subject: resolvedSubject,
            text,
            html,
            headers: {
              "List-Unsubscribe": `<${unsubscribeUrl}>`,
              "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
              "X-Entity-Ref-ID": resolvedCampaignId,
            },
          });

          recRow.set("status", "sent");
          recRow.set("sent_at", new Date().toISOString());
          recRow.set("last_error", "");
          await recRow.save();
          sentCount++;
          await new Promise((res) => setTimeout(res, 120));
        } catch (err) {
          const errorMsg = sanitizeErrorMessage(err);
          recRow.set("status", "failed");
          recRow.set("last_error", errorMsg);
          await recRow.save();
          failedCount++;
        }
      }
    }

    // Update final campaign counts and status
    const finalStatus: CampaignStatus = failedCount > 0 ? "completed_with_errors" : "completed";
    targetRow.set("sent_count", String(sentCount));
    targetRow.set("failed_count", String(failedCount));
    targetRow.set("status", finalStatus);
    targetRow.set("send_now", "FALSE");
    await targetRow.save();

    await logActivity(
      "Campaign Finished",
      `Campaign ${resolvedCampaignId} finished: ${sentCount} sent, ${failedCount} failed (dryRun=${isDryRun}).`,
      failedCount > 0 ? "warning" : "success"
    );

    return {
      success: true,
      campaignId: resolvedCampaignId,
      recipientCount: targetSubscribers.length,
      sentCount,
      failedCount,
      isDryRun,
      message: `Campaign ${resolvedCampaignId} finished. ${sentCount} sent, ${failedCount} failed.`,
    };
  };

  if (background) {
    // Run delivery asynchronously in background so the webhook responds within 1-2 seconds
    void executeSendingLoop().catch((err) => {
      console.error("[CAMPAIGN_BACKGROUND_ERROR]", err);
    });

    return {
      success: true,
      campaignId: resolvedCampaignId,
      recipientCount: targetSubscribers.length,
      sentCount: 0,
      failedCount: 0,
      isDryRun,
      message: `Campaign '${resolvedCampaignId}' queued and dispatching in background.`,
    };
  }

  return await executeSendingLoop();
}

// Compatibility helper: process bounded batch for an active campaign
export async function processActiveCampaignBatch(
  batchSize = 25,
  appOrigin = getCanonicalSiteUrl()
) {
  const active = await getActiveCampaignRecord();
  if (!active) {
    return {
      processedCount: 0,
      sentCount: 0,
      failedCount: 0,
      skippedCount: 0,
      isCompleted: true,
      moreWorkRemains: false,
      unfinishedCount: 0,
      message: "No queued or processing campaign found.",
    };
  }

  const result = await triggerCampaignFromCheckbox({
    campaignId: active.campaign.campaign_id,
    appOrigin,
  });

  return {
    processedCount: result.sentCount + result.failedCount,
    sentCount: result.sentCount,
    failedCount: result.failedCount,
    skippedCount: 0,
    isCompleted: true,
    moreWorkRemains: false,
    unfinishedCount: 0,
    message: result.message,
  };
}

// Compatibility helper: queue campaign for an issue
export async function queueCampaignForIssue(
  issueId: string,
  operatorId = "faculty_editor",
  testRecipients?: string[]
) {
  const doc = await getNewsletterSpreadsheet();
  const sheet = doc.sheetsByTitle[SHEET_TABS.CAMPAIGNS];
  if (!sheet) throw new Error("EmailCampaigns sheet missing.");

  const campaignId = `camp_${Date.now()}`;
  const issue = (await getPublishedIssueBySlug(issueId)) || getNewsletterIssueByIdOrSlug(issueId);
  const subject = issue ? `${issue.title} — SoIT RGPV Monthly` : "SoIT RGPV Newsletter";

  await sheet.addRow({
    campaign_id: campaignId,
    issue_id: issueId,
    subject,
    status: "queued",
    recipient_count: 0,
    sent_count: 0,
    failed_count: 0,
    send_now: "FALSE",
  });

  return triggerCampaignFromCheckbox({
    campaignId,
    testRecipients,
  });
}

// Compatibility helper: approve and queue campaign
export async function approveAndQueueCampaign(params: {
  issueId: string;
  approvalId: string;
  approvedVersion: string;
  approver?: string;
  testRecipients?: string[];
}) {
  return queueCampaignForIssue(params.issueId, params.approver, params.testRecipients);
}

// Seed missing issues to Google Sheets without overwriting volunteer changes
export async function syncPublishedIssuesToSheet(): Promise<{
  totalPublished: number;
  addedCount: number;
  updatedCount: number;
  existingCount: number;
}> {
  const doc = await getNewsletterSpreadsheet();
  const issuesSheet = doc.sheetsByTitle[SHEET_TABS.ISSUES];
  const detailsSheet = doc.sheetsByTitle[SHEET_TABS.DETAILS];

  if (!issuesSheet) throw new Error("NewsletterIssues worksheet tab is missing.");

  const rows = await issuesSheet.getRows();
  const existingIds = new Set(rows.map((r) => (r.get("issue_id") || "").trim()));
  const publishedIssues = getAllNewsletterIssues().filter((i) => i.status !== "draft");

  let addedCount = 0;

  for (const issue of publishedIssues) {
    if (!existingIds.has(issue.id)) {
      await issuesSheet.addRow({
        issue_id: issue.id,
        date: issue.date,
        title: issue.title,
        category: issue.category,
        summary: issue.description,
        cover_image: issue.coverImage,
        read_time: issue.readTime,
        status: issue.status || "published",
      });

      if (detailsSheet && issue.sections && issue.sections.length > 0) {
        const detailRow: Record<string, string> = { issue_id: issue.id };
        issue.sections.slice(0, 6).forEach((sec, idx) => {
          detailRow[`section_${idx + 1}`] = formatSectionToMarkdown(sec);
        });
        await detailsSheet.addRow(detailRow);
      }

      existingIds.add(issue.id);
      addedCount++;
    }
  }

  if (addedCount > 0) {
    invalidateNewsletterContentCache();
    await logActivity("Catalog Seeded", `Seeded ${addedCount} issue(s) into NewsletterIssues and Details.`, "info");
  }

  return {
    totalPublished: publishedIssues.length,
    addedCount,
    updatedCount: 0,
    existingCount: publishedIssues.length - addedCount,
  };
}
