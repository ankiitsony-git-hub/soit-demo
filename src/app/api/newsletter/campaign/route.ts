import { NextResponse } from "next/server";
import {
  triggerCampaignFromCheckbox,
  publishNewsletterIssue,
  getActiveCampaignRecord,
  getNewsletterSpreadsheet,
  syncPublishedIssuesToSheet,
  isGoogleSheetsConfigured,
  processActiveCampaignBatch,
  getPublishedNewsletterIssues,
  computeIssueContentVersion,
  SHEET_TABS,
} from "@/lib/newsletter";
import {
  verifyNewsletterAutomationAuth,
  unauthorizedApiResponse,
  errorApiResponse,
} from "@/lib/newsletter-api";

// Query current campaign state and published issues
export async function GET(request: Request) {
  if (!verifyNewsletterAutomationAuth(request)) {
    return unauthorizedApiResponse(
      "Unauthorized. Provide a valid Bearer token matching NEWSLETTER_ADMIN_KEY or NEWSLETTER_APPS_SCRIPT_SECRET."
    );
  }

  try {
    let activeCampaign = null;
    let subscriberCount = 0;

    if (isGoogleSheetsConfigured()) {
      try {
        const active = await getActiveCampaignRecord();
        activeCampaign = active ? active.campaign : null;

        const doc = await getNewsletterSpreadsheet();
        const subSheet = doc.sheetsByTitle[SHEET_TABS.SUBSCRIBERS];
        if (subSheet) {
          const rows = await subSheet.getRows();
          subscriberCount = rows.filter((r) => (r.get("status") || "").trim().toLowerCase() === "active").length;
        }

        // Seed missing issues to Google Sheets if needed
        await syncPublishedIssuesToSheet();
      } catch (sheetsErr) {
        console.warn("[NEWSLETTER_SHEETS_WARN]", sheetsErr);
      }
    }

    const issues = await getPublishedNewsletterIssues();
    const publishedIssues = issues.map((i) => ({
      id: i.id,
      slug: i.slug || i.id,
      title: i.title,
      date: i.date,
      month: i.month,
      year: i.year,
      category: i.category,
      contentVersion: computeIssueContentVersion(i),
      campaignEligible: Boolean(i.campaignEligible),
    }));

    return NextResponse.json({
      success: true,
      googleSheetsConfigured: isGoogleSheetsConfigured(),
      activeCampaign,
      activeSubscriberCount: subscriberCount,
      publishedIssues,
    });
  } catch (err) {
    return errorApiResponse(err, "Error fetching campaign status.");
  }
}

// Handle authorized campaign triggers, batch processing, and management
export async function POST(request: Request) {
  if (!verifyNewsletterAutomationAuth(request)) {
    return unauthorizedApiResponse(
      "Unauthorized. Provide a valid Bearer token matching NEWSLETTER_ADMIN_KEY or NEWSLETTER_APPS_SCRIPT_SECRET."
    );
  }

  if (!isGoogleSheetsConfigured()) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Google Sheets is not configured. Configure GOOGLE_CLIENT_EMAIL, GOOGLE_PRIVATE_KEY, and NEWSLETTER_SPREADSHEET_ID before managing campaigns.",
      },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      action?: string;
      campaignId?: string;
      issueId?: string;
      subject?: string;
      rowIndex?: number;
      batchSize?: number;
      isDryRun?: boolean;
      testRecipients?: string[];
      operator?: string;
    };

    const action = body.action || "trigger";

    // 1. Checkbox-driven trigger or manual campaign execution
    if (action === "trigger" || action === "approve" || action === "queue") {
      const result = await triggerCampaignFromCheckbox({
        campaignId: body.campaignId,
        issueId: body.issueId,
        subject: body.subject,
        rowIndex: body.rowIndex,
        isDryRun: body.isDryRun,
        testRecipients: body.testRecipients,
        background: true,
      });

      return NextResponse.json(result);
    }

    // 2. Publish an issue to the website and revalidate cache
    if (action === "publish") {
      if (!body.issueId) {
        return NextResponse.json(
          { success: false, message: "Parameter 'issueId' is required to publish an issue." },
          { status: 400 }
        );
      }

      const result = await publishNewsletterIssue(
        body.issueId,
        body.operator || "faculty_editor"
      );

      return NextResponse.json(result);
    }

    // 3. Process bounded batch
    if (action === "process") {
      const batchSize =
        typeof body.batchSize === "number" && body.batchSize > 0
          ? Math.min(body.batchSize, 50)
          : 25;

      const result = await processActiveCampaignBatch(batchSize);
      return NextResponse.json({ success: true, ...result });
    }

    // 4. Cancel a campaign
    if (action === "cancel") {
      if (!body.campaignId) {
        return NextResponse.json(
          { success: false, message: "Parameter 'campaignId' is required to cancel." },
          { status: 400 }
        );
      }

      const doc = await getNewsletterSpreadsheet();
      const campaignsSheet = doc.sheetsByTitle[SHEET_TABS.CAMPAIGNS];
      if (!campaignsSheet) throw new Error("EmailCampaigns sheet missing.");

      const rows = await campaignsSheet.getRows();
      const target = rows.find((r) => r.get("campaign_id") === body.campaignId);

      if (!target) {
        return NextResponse.json(
          { success: false, message: `Campaign ${body.campaignId} not found.` },
          { status: 404 }
        );
      }

      target.set("status", "cancelled");
      target.set("send_now", "FALSE");
      await target.save();

      return NextResponse.json({
        success: true,
        message: `Campaign ${body.campaignId} has been cancelled.`,
      });
    }

    return NextResponse.json(
      {
        success: false,
        message: `Unknown action '${action}'. Supported actions: 'trigger', 'publish', 'process', 'cancel'.`,
      },
      { status: 400 }
    );
  } catch (err) {
    console.error("[NEWSLETTER_CAMPAIGN_ERROR]", err);
    return errorApiResponse(
      err,
      "An unexpected error occurred while executing the campaign action."
    );
  }
}
