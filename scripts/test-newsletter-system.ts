import fs from "fs";
import path from "path";
import {
  computeIssueContentVersion,
  parseMarkdownSection,
  formatSectionToMarkdown,
  SHEET_TABS,
  TAB_HEADERS,
} from "../src/lib/newsletter";
import { verifyNewsletterAutomationAuth } from "../src/lib/newsletter-api";

// Automated verification test suite for the simplified SoIT Newsletter System
// Runs safely in memory without contacting real subscribers

let passedCount = 0;
let failedCount = 0;

function assert(condition: boolean, testName: string, details?: string): void {
  if (condition) {
    console.log(`  [PASS] ${testName}`);
    passedCount++;
  } else {
    console.error(`  [FAIL] ${testName}${details ? ` -> ${details}` : ""}`);
    failedCount++;
  }
}

async function runTests(): Promise<void> {
  console.log("\n================ SOIT NEWSLETTER SYSTEM AUDIT & TEST SUITE ================\n");

  // 1. Simplified Schema Verification
  console.log("1. Simplified Schema Verification (with ActivityLog)");
  const expectedTabs = ["NewsletterIssues", "NewsletterDetails", "EmailCampaigns", "Subscribers", "CampaignRecipients", "ActivityLog"];
  const actualTabs = Object.values(SHEET_TABS);
  assert(
    JSON.stringify(actualTabs.sort()) === JSON.stringify(expectedTabs.sort()),
    "Canonical tabs exist in SHEET_TABS including ActivityLog",
    `Actual: ${actualTabs.join(", ")}`
  );

  // Check exact column orders
  const issuesHeaders = TAB_HEADERS[SHEET_TABS.ISSUES];
  assert(
    JSON.stringify(issuesHeaders) ===
      JSON.stringify(["issue_id", "date", "title", "category", "summary", "cover_image", "read_time", "status"]),
    "NewsletterIssues has exact logical 8 columns in order"
  );

  const detailsHeaders = TAB_HEADERS[SHEET_TABS.DETAILS];
  assert(
    JSON.stringify(detailsHeaders) ===
      JSON.stringify(["issue_id", "section_1", "section_2", "section_3", "section_4", "section_5", "section_6"]),
    "NewsletterDetails has exact issue_id and section_1 through section_6 in order"
  );

  const campaignsHeaders = TAB_HEADERS[SHEET_TABS.CAMPAIGNS];
  assert(
    JSON.stringify(campaignsHeaders) ===
      JSON.stringify(["campaign_id", "issue_id", "subject", "status", "recipient_count", "sent_count", "failed_count", "send_now"]),
    "EmailCampaigns has send_now as the 8th and final column"
  );

  const subscribersHeaders = TAB_HEADERS[SHEET_TABS.SUBSCRIBERS];
  assert(
    subscribersHeaders[0] === "email" && subscribersHeaders[1] === "status",
    "Subscribers tab has minimal columns starting with email and status"
  );

  const recipientsHeaders = TAB_HEADERS[SHEET_TABS.RECIPIENTS];
  assert(
    JSON.stringify(recipientsHeaders) ===
      JSON.stringify(["campaign_id", "email", "status", "sent_at", "last_error"]),
    "CampaignRecipients has minimal tracking columns in order"
  );

  // 2. Markdown Section Parsing and Formatting Tests
  console.log("\n2. Markdown Section Parsing and Formatting");
  const markdownText = `## Student Innovation
Aspiring developers at SoIT continue to push technological boundaries with prototypes.

* Prototype 1: IoT Smart Agriculture
* Prototype 2: Campus Navigator

![Showcase Photo](/assets/demo.jpg)
[RGPV Portal](https://rgpv.ac.in)`;

  const parsedSection = parseMarkdownSection(markdownText, 1);
  assert(parsedSection !== null, "Markdown section successfully parsed");
  assert(parsedSection?.title === "Student Innovation", "Section title correctly extracted from ## heading");
  assert(parsedSection?.bulletPoints?.length === 2, "Bullet points correctly extracted (2 points)");
  assert(parsedSection?.images?.length === 1, "Image markdown correctly extracted");
  assert(parsedSection?.images?.[0]?.url === "/assets/demo.jpg", "Image URL correctly extracted");
  assert(parsedSection?.links?.length === 1, "Link markdown correctly extracted");
  assert(parsedSection?.links?.[0]?.url === "https://rgpv.ac.in", "Link URL correctly extracted");

  const reformattedMarkdown = formatSectionToMarkdown(parsedSection!);
  assert(reformattedMarkdown.includes("## Student Innovation"), "Section formats back to Markdown with heading");
  assert(reformattedMarkdown.includes("* Prototype 1: IoT Smart Agriculture"), "Section formats bullet points back to Markdown");

  // 3. Content Versioning Tests
  console.log("\n3. Deterministic Content Versioning");
  const baseIssue = {
    title: "AI Odyssey 2026",
    summary: "Annual flagship AI symposium and workshop",
    coverImage: "/assets/sample.jpg",
  };
  const v1 = computeIssueContentVersion(baseIssue);
  const v2 = computeIssueContentVersion(baseIssue);
  assert(v1 === v2, "Identical content produces identical hash");
  assert(v1.startsWith("v_") && v1.length === 18, "Content version format is deterministic (v_<16-hex>)");

  // 4. Authorization Security Tests
  console.log("\n4. Privileged API Authorization Verification");
  process.env.NEWSLETTER_ADMIN_KEY = "test-admin-secret-key-12345";
  process.env.NEWSLETTER_APPS_SCRIPT_SECRET = "test-apps-script-secret-67890";

  const reqNoAuth = new Request("http://localhost/api/newsletter/campaign");
  assert(verifyNewsletterAutomationAuth(reqNoAuth) === false, "Unauthorized request without Bearer token is rejected");

  const reqInvalidToken = new Request("http://localhost/api/newsletter/campaign", {
    headers: { Authorization: "Bearer wrong-token-xyz" },
  });
  assert(verifyNewsletterAutomationAuth(reqInvalidToken) === false, "Request with incorrect Bearer token is rejected");

  const reqAdminAuth = new Request("http://localhost/api/newsletter/campaign", {
    headers: { Authorization: "Bearer test-admin-secret-key-12345" },
  });
  assert(verifyNewsletterAutomationAuth(reqAdminAuth) === true, "Request with NEWSLETTER_ADMIN_KEY is authorized");

  const reqAppsScriptAuth = new Request("http://localhost/api/newsletter/campaign", {
    headers: { Authorization: "Bearer test-apps-script-secret-67890" },
  });
  assert(verifyNewsletterAutomationAuth(reqAppsScriptAuth) === true, "Request with NEWSLETTER_APPS_SCRIPT_SECRET is authorized");

  // 5. Single-Line Comment Policy Enforcement Audit
  console.log("\n5. Code Quality Audit: Strict Single-Line Comment Rule");
  const filesToCheck = [
    "src/lib/newsletter.ts",
    "src/lib/newsletter-api.ts",
    "src/lib/newsletter-templates.ts",
    "scripts/init-newsletter-sheet.ts",
    "scripts/newsletter-automation.gs",
    "scripts/test-local-campaign.ts",
    "src/app/api/newsletter/campaign/route.ts",
    "src/app/api/newsletter/subscribe/route.ts",
    "src/app/api/newsletter/unsubscribe/route.ts",
    "src/app/api/newsletter/sync/route.ts",
  ];

  let blockCommentViolations = 0;
  for (const relPath of filesToCheck) {
    const fullPath = path.join(process.cwd(), relPath);
    if (fs.existsSync(fullPath)) {
      const content = fs.readFileSync(fullPath, "utf8");
      const matches = content.match(/\/\*[\s\S]*?\*\//g);
      if (matches && matches.length > 0) {
        console.error(`  Violation in ${relPath}: found ${matches.length} block comment(s)`);
        blockCommentViolations += matches.length;
      }
    }
  }
  assert(blockCommentViolations === 0, "Zero block comments (/* ... */) in newsletter codebase files");

  // 6. Architectural Deprecation Audit: Zero Vercel Cron or CLI Broadcast
  console.log("\n6. Architectural Deprecation Audit: Zero Vercel Cron or CLI Broadcast");
  const vercelJsonPath = path.join(process.cwd(), "vercel.json");
  let vercelCronFound = false;
  if (fs.existsSync(vercelJsonPath)) {
    const vContent = fs.readFileSync(vercelJsonPath, "utf8");
    if (vContent.includes("crons")) {
      vercelCronFound = true;
    }
  }
  assert(!vercelCronFound, "vercel.json contains zero cron schedule entries");

  const broadcastScriptPath = path.join(process.cwd(), "scripts", "broadcast-newsletter.ts");
  assert(!fs.existsSync(broadcastScriptPath), "scripts/broadcast-newsletter.ts is permanently removed");

  const cronRoutePath = path.join(process.cwd(), "src", "app", "api", "newsletter", "cron", "route.ts");
  assert(!fs.existsSync(cronRoutePath), "src/app/api/newsletter/cron/route.ts is permanently removed");

  // Summary
  console.log("\n================ TEST SUITE RESULTS ================");
  console.log(`  Total Passed: ${passedCount}`);
  console.log(`  Total Failed: ${failedCount}`);
  console.log("====================================================\n");

  if (failedCount > 0) {
    process.exit(1);
  }
}

runTests().catch((err) => {
  console.error("Test execution error:", err);
  process.exit(1);
});
