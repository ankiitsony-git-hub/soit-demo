export type UserEmailType =
  | "contact_received"
  | "event_approved"
  | "event_rejected";

export const USER_EMAIL_SUBJECT = "Update on your submission | SoIT RGPV";

export const USER_EMAIL_STATUS_MESSAGES: Record<UserEmailType, string> = {
  contact_received:
    "Your query has been received successfully and has been forwarded to the concerned team for review.",
  event_approved:
    "Your event submission has been reviewed and approved. The event will now be processed for listing on the SoIT platform.",
  event_rejected:
    "Your event submission has been reviewed, but unfortunately, we’re unable to approve it for listing at this time. You may submit an updated request in the future if required.",
};

export interface UserEmailPayload {
  name: string;
  email: string;
  type: UserEmailType;
  title?: string;
  requestId?: string;
}

export interface BuiltUserEmail {
  subject: string;
  text: string;
  html: string;
  statusMessage: string;
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, char => {
    switch (char) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return char;
    }
  });
}

/**
 * Builds the user notification email using ONE single, reusable institutional template.
 * Only the status-specific message changes dynamically across the three states.
 * Optionally includes the submission title / event name and request ID for clear context.
 */
export function buildUserResponseEmail(payload: UserEmailPayload): BuiltUserEmail {
  const name = payload.name?.trim() || "Student / Colleague";
  const title = payload.title?.trim();
  const requestId = payload.requestId?.trim();
  const statusMessage = USER_EMAIL_STATUS_MESSAGES[payload.type];

  if (!statusMessage) {
    throw new Error(`Unsupported user email type: ${String(payload.type)}`);
  }

  const introText = title
    ? `We’re writing to update you regarding your recent submission for "${title}".`
    : "We’re writing to update you regarding your recent submission.";

  const detailsTextLines = title
    ? [
        "",
        "Submission Details:",
        `- ${payload.type === "contact_received" ? "Subject" : "Event"}: ${title}`,
        ...(requestId ? [`- Request ID: ${requestId}`] : []),
      ]
    : [];

  // Plain-text structure with clear event/query reference
  const text = [
    `Hi ${name},`,
    "",
    "Thank you for reaching out to the School of Information Technology, RGPV.",
    "",
    introText,
    ...detailsTextLines,
    "",
    statusMessage,
    "",
    "If any further information or action is required from your side, our team will get in touch with you through this email address.",
    "",
    "Thank you for connecting with the SoIT community.",
    "",
    "Regards,",
    "School of Information Technology",
    "Rajiv Gandhi Proudyogiki Vishwavidyalaya, Bhopal",
  ].join("\r\n");

  const safeName = escapeHtml(name);
  const safeTitle = title ? escapeHtml(title) : "";
  const safeRequestId = requestId ? escapeHtml(requestId) : "";
  const safeStatusMessage = escapeHtml(statusMessage);

  const introHtml = title
    ? `We’re writing to update you regarding your recent submission for <strong>&ldquo;${safeTitle}&rdquo;</strong>.`
    : "We’re writing to update you regarding your recent submission.";

  const detailsHtml = title
    ? `
              <!-- Submission Details Block -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 18px 0; background-color: #f1f5f9; border-radius: 6px; border: 1px solid #e2e8f0;">
                <tr>
                  <td style="padding: 12px 18px; font-size: 14px; color: #334155; line-height: 1.5;">
                    <div><strong>${payload.type === "contact_received" ? "Subject" : "Event"}:</strong> ${safeTitle}</div>
                    ${safeRequestId ? `<div style="margin-top: 4px; font-size: 13px; color: #64748b;"><strong>Request ID:</strong> ${safeRequestId}</div>` : ""}
                  </td>
                </tr>
              </table>`
    : "";

  // Exact matching HTML template with clean, mobile-responsive, email-safe styling and SoIT branding
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${USER_EMAIL_SUBJECT}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f4f6f9; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; color: #374151;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color: #f4f6f9; width: 100%; padding: 30px 15px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width: 600px; width: 100%; background-color: #ffffff; border-radius: 8px; border: 1px solid #e5e7eb; overflow: hidden; box-shadow: 0 2px 8px rgba(0,0,0,0.05);">
          <!-- Header -->
          <tr>
            <td style="background-color: #0a0080; padding: 24px 32px; text-align: left;">
              <h1 style="margin: 0; color: #ffffff; font-size: 20px; font-weight: 700; letter-spacing: 0.3px; line-height: 1.3;">
                School of Information Technology
              </h1>
              <p style="margin: 6px 0 0 0; color: #e0e7ff; font-size: 13px; font-weight: 400;">
                Rajiv Gandhi Proudyogiki Vishwavidyalaya, Bhopal
              </p>
            </td>
          </tr>

          <!-- Main Content -->
          <tr>
            <td style="padding: 32px; font-size: 15px; line-height: 1.65; color: #374151;">
              <p style="margin: 0 0 16px 0; font-size: 16px; font-weight: 600; color: #111827;">
                Hi ${safeName},
              </p>
              <p style="margin: 0 0 14px 0;">
                Thank you for reaching out to the School of Information Technology, RGPV.
              </p>
              <p style="margin: 0 0 14px 0;">
                ${introHtml}
              </p>
${detailsHtml}
              <!-- Dynamic Status Message Callout (Identical layout for all types) -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin: 22px 0; background-color: #f8fafc; border-left: 4px solid #0a0080; border-radius: 4px;">
                <tr>
                  <td style="padding: 16px 20px; font-size: 15px; line-height: 1.6; color: #1e293b;">
                    ${safeStatusMessage}
                  </td>
                </tr>
              </table>


              <p style="margin: 0 0 16px 0;">
                If any further information or action is required from your side, our team will get in touch with you through this email address.
              </p>
              <p style="margin: 0 0 24px 0;">
                Thank you for connecting with the SoIT community.
              </p>

              <!-- Sign-off -->
              <p style="margin: 0; font-size: 14px; line-height: 1.5; color: #111827;">
                Regards,<br>
                <strong>School of Information Technology</strong><br>
                <span style="color: #4b5563;">Rajiv Gandhi Proudyogiki Vishwavidyalaya, Bhopal</span>
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f9fafb; padding: 18px 32px; border-top: 1px solid #e5e7eb; font-size: 12px; line-height: 1.5; color: #6b7280; text-align: center;">
              <p style="margin: 0 0 4px 0;">
                RGPV Campus, Airport Road, Gandhi Nagar, Bhopal, Madhya Pradesh 462033
              </p>
              <p style="margin: 0; color: #9ca3af;">
                This is an automated notification from SoIT RGPV.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return {
    subject: USER_EMAIL_SUBJECT,
    text,
    html,
    statusMessage,
  };
}
