import { NextResponse, after } from "next/server";
import {
  subscribeUser,
  isGoogleSheetsConfigured,
  logActivity,
  sendNewsletterWelcomeEmail,
} from "@/lib/newsletter";
import {
  checkNewsletterRateLimit,
  getClientIp,
  isValidEmailFormat,
  deriveRequestOrigin,
  errorApiResponse,
} from "@/lib/newsletter-api";

// Public endpoint for handling user newsletter subscriptions with non-blocking welcome email.
export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);

    if (!checkNewsletterRateLimit(ip)) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Too many subscription attempts. Please try again in a few minutes.",
        },
        { status: 429 }
      );
    }

    let body: { email?: unknown; consent?: unknown; source?: unknown };
    try {
      body = (await request.json()) as typeof body;
    } catch {
      return NextResponse.json(
        { success: false, message: "Invalid JSON request payload." },
        { status: 400 }
      );
    }

    const rawEmail = typeof body.email === "string" ? body.email.trim() : "";
    const normalizedEmail = rawEmail.toLowerCase();
    const consent = body.consent === true;
    const source =
      typeof body.source === "string" ? body.source.trim() : "website";

    // 1. Validation
    if (!normalizedEmail) {
      return NextResponse.json(
        { success: false, message: "Email address is required." },
        { status: 400 }
      );
    }

    if (!isValidEmailFormat(normalizedEmail)) {
      return NextResponse.json(
        { success: false, message: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (!consent) {
      return NextResponse.json(
        {
          success: false,
          message: "Explicit consent is required to receive newsletter updates.",
        },
        { status: 400 }
      );
    }

    // 2. Check if Google Sheets is configured
    if (!isGoogleSheetsConfigured()) {
      return NextResponse.json({
        success: true,
        isDemo: true,
        message:
          "Demo mode: Google Sheets credentials are not configured yet on this environment. Validation succeeded.",
      });
    }

    // 3. Process subscription in Google Sheets
    const subResult = await subscribeUser(normalizedEmail, source);

    // 4. Handle already subscribed case
    if (subResult.result === "already_subscribed") {
      return NextResponse.json({
        success: true,
        result: "already_subscribed",
        emailSent: false,
        message:
          subResult.message || "You are already subscribed to the SoIT newsletter.",
      });
    }

    // 5. Schedule welcome email dispatch in the background via after()
    const appOrigin = deriveRequestOrigin(request);

    after(async () => {
      try {
        const mailResult = await sendNewsletterWelcomeEmail({
          email: normalizedEmail,
          unsubscribeToken: subResult.unsubscribeToken,
          appOrigin,
        });

        if (mailResult.success) {
          await logActivity(
            "Welcome Email Sent",
            `Confirmation welcome email dispatched to ${normalizedEmail}.`,
            "success"
          );
        } else {
          await logActivity(
            "Welcome Email Delivery Issue",
            `Welcome email could not be sent to ${normalizedEmail}: ${mailResult.error || "Unknown error"}`,
            "warning"
          );
        }
      } catch (mailErr) {
        const errMsg =
          mailErr instanceof Error ? mailErr.message : "Unexpected mail error";
        console.error("[NEWSLETTER_WELCOME_DISPATCH_EXCEPTION]", {
          recipientDomain: normalizedEmail.split("@")[1],
          error: errMsg,
        });
        await logActivity(
          "Welcome Email Exception",
          `Exception while dispatching welcome email to ${normalizedEmail}: ${errMsg}`,
          "warning"
        );
      }
    });

    // 6. Return response immediately without waiting for SMTP
    const message =
      subResult.result === "reactivated"
        ? "Welcome back! Your subscription has been reactivated, and a confirmation email has been sent to your inbox."
        : "Thank you for subscribing to the SoIT newsletter! A confirmation email has been sent to your inbox.";

    return NextResponse.json({
      success: true,
      result: subResult.result,
      emailSent: true,
      message,
    });
  } catch (err) {
    console.error("[NEWSLETTER_SUBSCRIBE_ERROR]", err);
    return errorApiResponse(
      err,
      "An unexpected error occurred while processing your subscription. Please try again later."
    );
  }
}
