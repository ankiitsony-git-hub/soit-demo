import { GoogleSpreadsheet } from "google-spreadsheet";
import { JWT } from "google-auth-library";
import fs from "fs";
import path from "path";
import {
  SHEET_TABS,
  TAB_HEADERS,
  formatSectionToMarkdown,
} from "../src/lib/newsletter";
import { NEWSLETTER_ISSUES } from "../src/data/newsletter";

// Create timestamped local backup of all spreadsheet worksheets and rows
async function backupSpreadsheet(doc: GoogleSpreadsheet): Promise<string> {
  const backupDir = path.join(process.cwd(), "scripts", "backups");
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const backupPath = path.join(backupDir, `newsletter-backup-${timestamp}.json`);

  const dump: Record<string, { headers: string[]; rows: Record<string, string>[] }> = {};

  for (const [title, sheet] of Object.entries(doc.sheetsByTitle)) {
    let headers: string[] = [];
    try {
      await sheet.loadHeaderRow();
      headers = sheet.headerValues || [];
    } catch {
      headers = [];
    }
    let rowsData: Record<string, string>[] = [];
    try {
      const rows = await sheet.getRows();
      rowsData = rows.map((r) => r.toObject());
    } catch {
      // Empty sheet
    }

    dump[title] = {
      headers,
      rows: rowsData,
    };
  }

  fs.writeFileSync(backupPath, JSON.stringify(dump, null, 2), "utf8");
  return backupPath;
}

// Load the most comprehensive pre-migration backup for safe column mapping
function loadBestBackupData(): Record<string, { headers: string[]; rows: Record<string, string>[] }> | null {
  const backupDir = path.join(process.cwd(), "scripts", "backups");
  if (!fs.existsSync(backupDir)) return null;

  const files = fs.readdirSync(backupDir).filter((f) => f.endsWith(".json")).sort();
  if (files.length === 0) return null;

  // Prefer the 2026-10-25 backup which has the full original unshifted columns
  const originalBackup = files.find((f) => f.includes("2026-10-25T09-23-05"));
  const targetFile = originalBackup || files[files.length - 1];
  if (!targetFile) return null;
  const filePath = path.join(backupDir, targetFile);
  console.log(`Loaded source backup for migration mapping: ${targetFile}`);

  try {
    return JSON.parse(fs.readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}

// Main migration and setup routine
async function main(): Promise<void> {
  console.log("\n================ SOIT NEWSLETTER SHEET MIGRATION ================\n");

  const sheetId: string | undefined = process.env.NEWSLETTER_SPREADSHEET_ID;
  const email: string | undefined =
    process.env.GOOGLE_CLIENT_EMAIL || process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const rawKey: string | undefined =
    process.env.GOOGLE_PRIVATE_KEY || process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY;

  if (!sheetId) {
    console.error("Error: NEWSLETTER_SPREADSHEET_ID is missing from .env.local.");
    process.exit(1);
  }

  if (!email || !rawKey) {
    console.error("Error: Google Service Account credentials missing in .env.local.");
    process.exit(1);
  }

  const key = rawKey.replace(/\\n/g, "\n");
  const auth = new JWT({
    email,
    key,
    scopes: ["https://www.googleapis.com/auth/spreadsheets"],
  });

  const doc = new GoogleSpreadsheet(sheetId, auth);
  await doc.loadInfo();
  console.log(`Connected to Spreadsheet: "${doc.title}" (Total tabs: ${doc.sheetCount})`);

  const args: string[] = process.argv.slice(2);

  if (args.includes("--help") || args.includes("-h")) {
    console.log(`
Usage: npm run newsletter:init -- [options]

Options:
  --help, -h       Show this help message
  --inventory      Display inventory of all tabs, row counts, and current column headers
  --backup         Create a local JSON backup of all tabs and rows in scripts/backups/
  --dry-run        Verify connection and report plan without modifying spreadsheet
`);
    process.exit(0);
  }

  if (args.includes("--inventory")) {
    console.log("\n---------------- CURRENT SPREADSHEET INVENTORY ----------------");
    for (const [title, sheet] of Object.entries(doc.sheetsByTitle)) {
      let headers: string[] = [];
      try {
        await sheet.loadHeaderRow();
        headers = sheet.headerValues || [];
      } catch {
        headers = [];
      }
      let dataRows = 0;
      try {
        const rows = await sheet.getRows();
        dataRows = rows.length;
      } catch {
        // No data rows
      }
      console.log(`• Tab: "${title}" (${dataRows} data rows)`);
      console.log(`  Headers: [ ${headers.join(", ")} ]`);
    }
    console.log("----------------------------------------------------------------\n");
    process.exit(0);
  }

  if (args.includes("--backup")) {
    const backupFile = await backupSpreadsheet(doc);
    console.log(`Spreadsheet backup created successfully: ${backupFile}\n`);
    process.exit(0);
  }

  if (args.includes("--dry-run")) {
    console.log("\n[DRY RUN] Simulation complete! Connection verified. No modifications made.\n");
    process.exit(0);
  }

  // 1. Mandatory Pre-Migration Backup
  console.log("\nStep 1: Creating automated pre-migration backup...");
  const autoBackup = await backupSpreadsheet(doc);
  console.log(`Backup saved to: ${autoBackup}`);

  // Load original historical backup data to recover authentic subscribers and campaigns
  const historicalData = loadBestBackupData();

  // 2. Setup the 5 canonical tabs
  console.log("\nStep 2: Preparing the 5 canonical worksheets...");

  // Tab 1: NewsletterIssues
  let issuesSheet = doc.sheetsByTitle[SHEET_TABS.ISSUES];
  const issuesHeaders = [...TAB_HEADERS[SHEET_TABS.ISSUES]];
  if (!issuesSheet) {
    console.log(`Creating tab "${SHEET_TABS.ISSUES}"...`);
    issuesSheet = await doc.addSheet({
      title: SHEET_TABS.ISSUES,
      headerValues: issuesHeaders,
    });
  } else {
    await issuesSheet.clear();
    await issuesSheet.setHeaderRow(issuesHeaders);
  }

  // Tab 2: NewsletterDetails
  let detailsSheet = doc.sheetsByTitle[SHEET_TABS.DETAILS];
  const detailsHeaders = [...TAB_HEADERS[SHEET_TABS.DETAILS]];
  if (!detailsSheet) {
    console.log(`Creating tab "${SHEET_TABS.DETAILS}"...`);
    detailsSheet = await doc.addSheet({
      title: SHEET_TABS.DETAILS,
      headerValues: detailsHeaders,
    });
  } else {
    await detailsSheet.clear();
    await detailsSheet.setHeaderRow(detailsHeaders);
  }

  // Tab 3: EmailCampaigns
  let campaignsSheet = doc.sheetsByTitle[SHEET_TABS.CAMPAIGNS];
  const legacyCampaignsSheet = doc.sheetsByTitle["Campaigns"];
  const campaignsHeaders = [...TAB_HEADERS[SHEET_TABS.CAMPAIGNS]];

  if (!campaignsSheet && legacyCampaignsSheet) {
    await legacyCampaignsSheet.updateProperties({ title: SHEET_TABS.CAMPAIGNS });
    campaignsSheet = legacyCampaignsSheet;
    await campaignsSheet.clear();
    await campaignsSheet.setHeaderRow(campaignsHeaders);
  } else if (!campaignsSheet) {
    console.log(`Creating tab "${SHEET_TABS.CAMPAIGNS}"...`);
    campaignsSheet = await doc.addSheet({
      title: SHEET_TABS.CAMPAIGNS,
      headerValues: campaignsHeaders,
    });
  } else {
    await campaignsSheet.clear();
    await campaignsSheet.setHeaderRow(campaignsHeaders);
  }

  // Tab 4: Subscribers
  let subscribersSheet = doc.sheetsByTitle[SHEET_TABS.SUBSCRIBERS];
  const subscribersHeaders = [...TAB_HEADERS[SHEET_TABS.SUBSCRIBERS]];
  if (!subscribersSheet) {
    console.log(`Creating tab "${SHEET_TABS.SUBSCRIBERS}"...`);
    subscribersSheet = await doc.addSheet({
      title: SHEET_TABS.SUBSCRIBERS,
      headerValues: subscribersHeaders,
    });
  } else {
    await subscribersSheet.clear();
    await subscribersSheet.setHeaderRow(subscribersHeaders);
  }

  // Tab 5: CampaignRecipients
  let recipientsSheet = doc.sheetsByTitle[SHEET_TABS.RECIPIENTS];
  const recipientsHeaders = [...TAB_HEADERS[SHEET_TABS.RECIPIENTS]];
  if (!recipientsSheet) {
    console.log(`Creating tab "${SHEET_TABS.RECIPIENTS}"...`);
    recipientsSheet = await doc.addSheet({
      title: SHEET_TABS.RECIPIENTS,
      headerValues: recipientsHeaders,
    });
  } else {
    await recipientsSheet.clear();
    await recipientsSheet.setHeaderRow(recipientsHeaders);
  }

  // Tab 6: ActivityLog
  let logsSheet = doc.sheetsByTitle[SHEET_TABS.LOGS];
  const logsHeaders = [...TAB_HEADERS[SHEET_TABS.LOGS]];
  if (!logsSheet) {
    console.log(`Creating tab "${SHEET_TABS.LOGS}"...`);
    logsSheet = await doc.addSheet({
      title: SHEET_TABS.LOGS,
      headerValues: logsHeaders,
    });
  } else {
    await logsSheet.clear();
    await logsSheet.setHeaderRow(logsHeaders);
  }

  // 3. Migrate and seed NewsletterIssues and NewsletterDetails
  console.log("\nStep 3: Migrating NewsletterIssues and NewsletterDetails...");
  const issueRowsToAdd: Record<string, string>[] = [];
  const detailRowsToAdd: Record<string, string>[] = [];

  for (const issue of NEWSLETTER_ISSUES) {
    issueRowsToAdd.push({
      issue_id: issue.id,
      date: issue.date,
      title: issue.title,
      category: issue.category,
      summary: issue.description,
      cover_image: issue.coverImage,
      read_time: issue.readTime,
      status: issue.status || "published",
    });

    if (issue.sections && issue.sections.length > 0) {
      const detailRowData: Record<string, string> = { issue_id: issue.id };
      issue.sections.slice(0, 6).forEach((section, sIdx) => {
        detailRowData[`section_${sIdx + 1}`] = formatSectionToMarkdown(section);
      });
      detailRowsToAdd.push(detailRowData);
    }
  }

  if (issueRowsToAdd.length > 0) {
    await issuesSheet.addRows(issueRowsToAdd);
    console.log(`Populated ${issueRowsToAdd.length} issue(s) into NewsletterIssues.`);
  }

  if (detailRowsToAdd.length > 0) {
    await detailsSheet.addRows(detailRowsToAdd);
    console.log(`Populated ${detailRowsToAdd.length} issue detail row(s) into NewsletterDetails.`);
  }

  // 4. Migrate Subscribers with correct column mapping
  console.log("\nStep 4: Migrating authentic Subscribers records...");
  const rawSubs = historicalData?.Subscribers?.rows || [];
  const validSubs: Record<string, string>[] = [];

  for (const s of rawSubs) {
    const email = (s.email || "").trim().toLowerCase();
    if (email && email.includes("@")) {
      validSubs.push({
        email,
        status: (s.status || s.subscription_status || "active").toLowerCase(),
        subscribed_at: s.subscribed_at || s.consent_at || s.created_at || new Date().toISOString(),
        unsubscribed_at: s.unsubscribed_at || "",
        unsubscribe_token: s.unsubscribe_token || "",
        consent_source: s.source || s.consent_source || "website",
        confirmed_at: s.confirmed_at || s.consent_at || s.subscribed_at || new Date().toISOString(),
      });
    }
  }

  if (validSubs.length > 0) {
    await subscribersSheet.addRows(validSubs);
    console.log(`Migrated ${validSubs.length} authentic subscriber(s) into Subscribers tab.`);
  } else {
    console.log("No previous subscribers found to migrate.");
  }

  // 5. Migrate EmailCampaigns with send_now = FALSE
  console.log("\nStep 5: Migrating EmailCampaigns records...");
  const rawCampaigns = historicalData?.Campaigns?.rows || [];
  const validCampaigns: Record<string, string>[] = [];

  for (const c of rawCampaigns) {
    if (c.campaign_id) {
      validCampaigns.push({
        campaign_id: c.campaign_id,
        issue_id: c.issue_id || "soit-monthly-2026-10",
        subject: c.subject || "SoIT RGPV Monthly Newsletter",
        status: (c.status || "completed").toLowerCase(),
        recipient_count: c.total_recipients || "0",
        sent_count: c.sent_count || "0",
        failed_count: c.failed_count || "0",
        send_now: "FALSE",
      });
    }
  }

  if (validCampaigns.length > 0) {
    await campaignsSheet.addRows(validCampaigns);
    console.log(`Migrated ${validCampaigns.length} campaign(s) into EmailCampaigns.`);
  }

  // 6. Migrate CampaignRecipients
  console.log("\nStep 6: Migrating CampaignRecipients records...");
  const rawRecipients = historicalData?.CampaignRecipients?.rows || [];
  const validRecipients: Record<string, string>[] = [];

  for (const r of rawRecipients) {
    if (r.campaign_id && r.email) {
      validRecipients.push({
        campaign_id: r.campaign_id,
        email: r.email,
        status: (r.status || "sent").toLowerCase(),
        sent_at: r.sent_at || "",
        last_error: r.last_error || "",
      });
    }
  }

  if (validRecipients.length > 0) {
    // Insert in batches of 100
    const CHUNK_SIZE = 100;
    for (let i = 0; i < validRecipients.length; i += CHUNK_SIZE) {
      const chunk = validRecipients.slice(i, i + CHUNK_SIZE);
      await recipientsSheet.addRows(chunk);
    }
    console.log(`Migrated ${validRecipients.length} delivery record(s) into CampaignRecipients.`);
  }

  // 7. Migrate ActivityLog records
  console.log("\nStep 7: Migrating ActivityLog records...");
  const rawLogs = historicalData?.ActivityLog?.rows || [];
  const validLogs: Record<string, string>[] = [];

  for (const l of rawLogs) {
    if (l.action) {
      validLogs.push({
        timestamp: l.timestamp || new Date().toISOString(),
        action: l.action,
        details: l.details || "",
        status: (l.status || "info").toLowerCase(),
        actor: l.actor || "system",
        entity_type: l.entity_type || "Newsletter",
        entity_id: l.entity_id || "",
      });
    }
  }

  if (validLogs.length > 0) {
    const CHUNK_SIZE = 100;
    for (let i = 0; i < validLogs.length; i += CHUNK_SIZE) {
      const chunk = validLogs.slice(i, i + CHUNK_SIZE);
      await logsSheet.addRows(chunk);
    }
    console.log(`Migrated ${validLogs.length} audit log record(s) into ActivityLog.`);
  }

  console.log("\n================ MIGRATION COMPLETED SUCCESSFULLY ================\n");
  console.log("Summary of 6 canonical tabs:");
  console.log("  1. NewsletterIssues   -> [ issue_id, date, title, category, summary, cover_image, read_time, status ]");
  console.log("  2. NewsletterDetails  -> [ issue_id, section_1, section_2, section_3, section_4, section_5, section_6 ]");
  console.log("  3. EmailCampaigns     -> [ campaign_id, issue_id, subject, status, recipient_count, sent_count, failed_count, send_now ]");
  console.log("  4. Subscribers        -> [ email, status, subscribed_at, unsubscribed_at, unsubscribe_token, consent_source, confirmed_at ]");
  console.log("  5. CampaignRecipients -> [ campaign_id, email, status, sent_at, last_error ]");
  console.log("  6. ActivityLog        -> [ timestamp, action, details, status, actor, entity_type, entity_id ]\n");
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
