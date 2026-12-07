import {
  isGoogleSheetsConfigured,
  isNewsletterSmtpConfigured,
  getNewsletterSpreadsheet,
  triggerCampaignFromCheckbox,
  subscribeUser,
  unsubscribeUserByToken,
  SHEET_TABS,
} from "../src/lib/newsletter";

// End-to-end local development and testing script for the simplified newsletter workflow
// Tests campaign send_now processing, live/dry-run dispatch to all subscribers, and subscriber lifecycle
async function runLocalCampaignTest(): Promise<void> {
  console.log("\n================ SOIT NEWSLETTER LOCAL DEVELOPMENT TEST ================\n");

  const args = process.argv.slice(2);
  const forceDryRun = args.includes("--dry-run");

  if (!isGoogleSheetsConfigured()) {
    console.log("Notice: Google Sheets credentials are not configured in .env.local.");
    console.log("To connect to a development sheet, set GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, and NEWSLETTER_SPREADSHEET_ID.");
    console.log("Local unit tests can still run via: npm run newsletter:test\n");
    return;
  }

  const doc = await getNewsletterSpreadsheet();
  console.log(`Connected to Google Sheet: "${doc.title}"`);

  // Verify the 6 canonical tabs
  const requiredTabs = [
    SHEET_TABS.ISSUES,
    SHEET_TABS.DETAILS,
    SHEET_TABS.CAMPAIGNS,
    SHEET_TABS.SUBSCRIBERS,
    SHEET_TABS.RECIPIENTS,
    SHEET_TABS.LOGS,
  ];

  console.log("\n1. Verifying canonical worksheet tabs...");
  for (const tab of requiredTabs) {
    const sheet = doc.sheetsByTitle[tab];
    if (sheet) {
      console.log(`   [OK] Tab "${tab}" found.`);
    } else {
      console.warn(`   [WARNING] Tab "${tab}" is missing. Run 'npm run newsletter:init' first.`);
    }
  }

  // Check for any campaign row with send_now checked
  console.log("\n2. Checking EmailCampaigns for checked send_now campaigns...");
  const campaignsSheet = doc.sheetsByTitle[SHEET_TABS.CAMPAIGNS];
  if (!campaignsSheet) {
    console.error("EmailCampaigns sheet missing. Please initialize the sheet.");
    return;
  }

  const rows = await campaignsSheet.getRows();
  let pendingCampaign = rows.find((r) => {
    const sendNow = String(r.get("send_now") || "").trim().toUpperCase();
    const st = (r.get("status") || "").trim().toLowerCase();
    return (sendNow === "TRUE" || sendNow === "1") && st !== "completed";
  });

  if (!pendingCampaign) {
    console.log("   No row in EmailCampaigns currently has send_now checked.");
    console.log("   Creating a local test campaign row with send_now = TRUE for testing...");

    const testCampaignId = `test_camp_${Date.now()}`;
    pendingCampaign = await campaignsSheet.addRow({
      campaign_id: testCampaignId,
      issue_id: "soit-monthly-2026-10",
      subject: "SoIT Monthly — October 2026 Edition",
      status: "draft",
      recipient_count: 0,
      sent_count: 0,
      failed_count: 0,
      send_now: "TRUE",
    });
    console.log(`   Created test campaign "${testCampaignId}" with send_now = TRUE.`);
  } else {
    console.log(`   Found checked campaign: "${pendingCampaign.get("campaign_id")}" (Issue: ${pendingCampaign.get("issue_id")})`);
  }

  // Determine whether to send real emails via SMTP to all subscribers or simulate
  const smtpConfigured = isNewsletterSmtpConfigured();
  const isDryRun = forceDryRun || !smtpConfigured;

  console.log("\n3. Processing email sending to ALL active subscribers (real + test)...");
  if (isDryRun) {
    if (forceDryRun) {
      console.log("   Mode: Simulated Dry-Run (--dry-run flag active). No real emails sent.");
    } else {
      console.log("   Notice: SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASSWORD) not configured in .env.local.");
      console.log("   Running in simulated dry-run mode. To send real emails, provide SMTP credentials in .env.local.");
    }
  } else {
    console.log("   Mode: LIVE SMTP DELIVERY active! Emails will be sent to ALL active subscribers.");
  }

  const result = await triggerCampaignFromCheckbox({
    campaignId: pendingCampaign.get("campaign_id"),
    isDryRun,
  });

  console.log("\n   Campaign Processing Result:");
  console.log(`   - Campaign ID: ${result.campaignId}`);
  console.log(`   - Total Subscribers: ${result.recipientCount}`);
  console.log(`   - Sent Count: ${result.sentCount}`);
  console.log(`   - Failed Count: ${result.failedCount}`);
  console.log(`   - Status: ${result.message}`);

  // Test subscriber lifecycle safely with a test email
  console.log("\n4. Testing subscriber lifecycle safely...");
  const testEmail = `test_dev_${Date.now()}@example.com`;
  const subResult = await subscribeUser(testEmail, "local_test_runner");
  console.log(`   Subscribed test user (${testEmail}): ${subResult.result}`);

  if (subResult.unsubscribeToken) {
    const unsubResult = await unsubscribeUserByToken(subResult.unsubscribeToken);
    console.log(`   Unsubscribed test user (${testEmail}): ${unsubResult.message}`);
  }

  console.log("\n================ LOCAL TEST COMPLETED SUCCESSFULLY ================\n");
}

runLocalCampaignTest().catch((err) => {
  console.error("Local campaign test error:", err);
  process.exit(1);
});
