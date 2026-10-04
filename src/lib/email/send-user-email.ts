import nodemailer, { type SendMailOptions } from "nodemailer";
import { smtpConfig, isMailbox } from "../events/config.server";
import {
  buildUserResponseEmail,
  type UserEmailType,
} from "./user-response-template";

export interface SendUserEmailInput {
  name: string;
  email: string;
  type: UserEmailType;
  title?: string;
  requestId?: string;
}

export interface SendUserEmailResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

export type MailTransporter = {
  sendMail: (options: SendMailOptions) => Promise<{
    messageId?: string;
    accepted?: string[];
  }>;
};


/**
 * Sends a server-side notification email to the user using the common reusable template.
 * Never exposes credentials to the client.
 * Failures do NOT throw destructive exceptions; they return a failure result and log safely.
 */
export async function sendUserEmail(
  input: SendUserEmailInput,
  customTransporter?: MailTransporter
): Promise<SendUserEmailResult> {
  const email = input.email?.trim().toLowerCase();
  const name = input.name?.trim() || "";

  if (!email || !isMailbox(email)) {
    console.warn("[sendUserEmail] Invalid or missing recipient email address:", email || "(empty)");
    return { success: false, error: "Invalid recipient email address" };
  }

  let emailContent;
  try {
    emailContent = buildUserResponseEmail({
      name,
      email,
      type: input.type,
      title: input.title,
      requestId: input.requestId,
    });
  } catch (templateError) {
    const message = templateError instanceof Error ? templateError.message : "Failed to build email template";
    console.error("[sendUserEmail] Template build failed:", message);
    return { success: false, error: message };
  }

  // Determine sender address
  const senderAddress = process.env.SMTP_FROM?.trim() || process.env.SMTP_USER?.trim() || "soit@rgpv.ac.in";

  try {
    let transporter: MailTransporter;

    if (customTransporter) {
      transporter = customTransporter;
    } else {
      const config = smtpConfig();
      transporter = nodemailer.createTransport(config);
    }

    const result = await transporter.sendMail({
      from: senderAddress,
      to: email,
      subject: emailContent.subject,
      text: emailContent.text,
      html: emailContent.html,
    });

    if (result.messageId) {
      return { success: true, messageId: result.messageId };
    }

    return { success: true };
  } catch (error) {
    const errorDetails = error instanceof Error ? error.message : "SMTP send failure";
    // Log safely without revealing passwords or internal host tokens
    console.error("[sendUserEmail] Failed to send user notification email:", {
      recipient: email,
      type: input.type,
      error: errorDetails,
    });
    return { success: false, error: errorDetails };
  }
}
