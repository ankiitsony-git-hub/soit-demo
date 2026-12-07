import { NextResponse } from "next/server";
import {
  unsubscribeUserByToken,
  isGoogleSheetsConfigured,
} from "@/lib/newsletter";
import { errorApiResponse } from "@/lib/newsletter-api";

// Process email unsubscription using secure token.
export async function POST(request: Request) {
  try {
    let token = "";

    try {
      const body = (await request.json()) as { token?: string };
      if (body && typeof body.token === "string") {
        token = body.token.trim();
      }
    } catch {
      // Fallback to query param if content-type was form or empty
      const url = new URL(request.url);
      token = url.searchParams.get("token") || "";
    }

    if (!token) {
      return NextResponse.json(
        { success: false, message: "Unsubscribe token is required." },
        { status: 400 }
      );
    }

    if (!isGoogleSheetsConfigured()) {
      return NextResponse.json({
        success: true,
        isDemo: true,
        message:
          "Demo mode: Google Sheets credentials are not configured yet on this environment. Token validation acknowledged.",
      });
    }

    const result = await unsubscribeUserByToken(token);

    if (!result.success) {
      return NextResponse.json(result, { status: 404 });
    }

    return NextResponse.json(result);
  } catch (err) {
    console.error("[NEWSLETTER_UNSUBSCRIBE_ERROR]", err);
    return errorApiResponse(
      err,
      "Failed to process unsubscribe request. Please try again."
    );
  }
}
