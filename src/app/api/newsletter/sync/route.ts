import { NextResponse } from "next/server";
import {
  syncPublishedIssuesToSheet,
  isGoogleSheetsConfigured,
} from "@/lib/newsletter";
import {
  verifyNewsletterAutomationAuth,
  unauthorizedApiResponse,
  errorApiResponse,
} from "@/lib/newsletter-api";

// Seed missing newsletter issues to Google Sheets without overwriting volunteer changes
export async function POST(request: Request) {
  if (!verifyNewsletterAutomationAuth(request)) {
    return unauthorizedApiResponse(
      "Unauthorized. A valid Bearer token matching NEWSLETTER_ADMIN_KEY or NEWSLETTER_APPS_SCRIPT_SECRET is required."
    );
  }

  // 2. Verify Google Sheets configuration
  if (!isGoogleSheetsConfigured()) {
    return NextResponse.json(
      {
        success: false,
        message:
          "Google Sheets integration is not configured on this environment.",
      },
      { status: 500 }
    );
  }

  // 3. Execute sync
  try {
    const result = await syncPublishedIssuesToSheet();

    return NextResponse.json({
      success: true,
      message: "Published newsletter issues synchronized successfully.",
      ...result,
    });
  } catch (err) {
    console.error("[NEWSLETTER_SYNC_ERROR]", err);
    return errorApiResponse(
      err,
      "An unexpected error occurred while syncing newsletter issues to Google Sheets."
    );
  }
}
