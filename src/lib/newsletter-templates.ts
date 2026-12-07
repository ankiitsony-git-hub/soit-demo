import type { NewsletterIssue } from "@/data/newsletter";

// Options for generating subscriber welcome emails.
export interface WelcomeEmailTemplateOptions {
  appOrigin: string;
  unsubscribeUrl?: string;
}

// Options for generating campaign newsletter issue emails.
export interface NewsletterEmailTemplateOptions {
  issue: NewsletterIssue;
  unsubscribeUrl: string;
  appOrigin?: string;
}

// Generate the branded HTML template for subscription confirmation.
export function generateWelcomeEmailHtml({
  appOrigin,
  unsubscribeUrl,
}: WelcomeEmailTemplateOptions): string {
  const newsletterUrl = `${appOrigin}/newsletter`;
  const websiteUrl = appOrigin;

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Welcome to the SoIT RGPV Newsletter!</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1f2937; -webkit-font-smoothing: antialiased; line-height: 1.6;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f3f4f6; padding: 24px 12px;">
    <tr>
      <td align="center">
        <!-- Main Card Container -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
          
          <!-- University Header Banner -->
          <tr>
            <td style="background-color: #0a0080; padding: 28px 24px; text-align: center;">
              <p style="margin: 0 0 6px 0; color: #ffb300; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em;">
                School of Information Technology, RGPV Bhopal
              </p>
              <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 800; letter-spacing: -0.01em;">
                Ideas, Innovation &amp; Insights
              </h1>
              <div style="height: 3px; width: 56px; background-color: #e30613; margin: 12px auto 0 auto; border-radius: 2px;"></div>
            </td>
          </tr>

          <!-- Confirmation Status Bar -->
          <tr>
            <td style="background-color: #f0fdf4; padding: 12px 24px; border-bottom: 1px solid #dcfce7; text-align: center;">
              <span style="display: inline-block; font-size: 13px; font-weight: 600; color: #166534;">
                &#10003; Subscription Confirmed
              </span>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 32px 28px;">
              <h2 style="margin: 0 0 16px 0; color: #111827; font-size: 20px; font-weight: 700; line-height: 1.35;">
                Welcome to the SoIT RGPV Newsletter!
              </h2>

              <p style="margin: 0 0 14px 0; font-size: 15px; color: #374151; line-height: 1.6;">
                Hello,
              </p>

              <p style="margin: 0 0 20px 0; font-size: 15px; color: #374151; line-height: 1.6;">
                Thank you for subscribing to the <strong>SoIT RGPV Newsletter</strong>!
              </p>

              <!-- Topic Highlights Card -->
              <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-left: 4px solid #0a0080; border-radius: 8px; padding: 18px 20px; margin-bottom: 24px;">
                <p style="margin: 0 0 12px 0; font-size: 12px; font-weight: 700; text-transform: uppercase; color: #0a0080; letter-spacing: 0.06em;">
                  You'll receive updates about:
                </p>
                <ul style="margin: 0; padding-left: 0; list-style-type: none; font-size: 14px; color: #374151; line-height: 1.7;">
                  <li style="margin-bottom: 8px;">
                    <span style="color: #0a0080; font-weight: bold; margin-right: 8px;">&bull;</span>
                    School events and campus activities
                  </li>
                  <li style="margin-bottom: 8px;">
                    <span style="color: #0a0080; font-weight: bold; margin-right: 8px;">&bull;</span>
                    Student achievements and projects
                  </li>
                  <li style="margin-bottom: 8px;">
                    <span style="color: #0a0080; font-weight: bold; margin-right: 8px;">&bull;</span>
                    Workshops, hackathons, and technical events
                  </li>
                  <li style="margin-bottom: 8px;">
                    <span style="color: #0a0080; font-weight: bold; margin-right: 8px;">&bull;</span>
                    AI, machine learning, and emerging technologies
                  </li>
                  <li style="margin-bottom: 0;">
                    <span style="color: #0a0080; font-weight: bold; margin-right: 8px;">&bull;</span>
                    Placements, opportunities, and important announcements
                  </li>
                </ul>
              </div>

              <p style="margin: 0 0 16px 0; font-size: 15px; color: #374151; line-height: 1.6;">
                Our goal is to keep you informed about the latest activities and opportunities from the School of Information Technology, RGPV Bhopal.
              </p>

              <p style="margin: 0 0 28px 0; font-size: 15px; color: #111827; font-weight: 600;">
                Stay curious, keep learning, and keep building!
              </p>

              <!-- Primary CTA Button -->
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 0 0 24px 0; width: 100%;">
                <tr>
                  <td align="center">
                    <a href="${newsletterUrl}" target="_blank" style="display: inline-block; background-color: #0a0080; color: #ffffff; text-decoration: none; font-size: 14px; font-weight: 600; padding: 12px 28px; border-radius: 8px; box-shadow: 0 2px 4px rgba(10, 0, 128, 0.2);">
                      Explore Newsletter &amp; Latest Editions &rarr;
                    </a>
                  </td>
                </tr>
              </table>

              <!-- Sign-off block -->
              <div style="margin-top: 24px; padding-top: 18px; border-top: 1px solid #f3f4f6; font-size: 14px; color: #4b5563; line-height: 1.5;">
                <p style="margin: 0 0 4px 0;">Regards,</p>
                <p style="margin: 0; font-weight: 700; color: #0a0080;">SoIT RGPV Newsletter Team</p>
                <p style="margin: 2px 0 0 0; color: #6b7280; font-size: 13px;">School of Information Technology, RGPV Bhopal</p>
              </div>
            </td>
          </tr>

          <!-- Footer Information -->
          <tr>
            <td style="background-color: #f9fafb; padding: 22px 24px; border-top: 1px solid #e5e7eb; text-align: center; font-size: 12px; color: #6b7280; line-height: 1.55;">
              <p style="margin: 0 0 6px 0; font-weight: 600; color: #374151;">
                School of Information Technology (SoIT), RGPV
              </p>
              <p style="margin: 0 0 14px 0; color: #6b7280;">
                Airport Road, Gandhi Nagar, Bhopal, Madhya Pradesh 462033 &bull;
                <a href="${websiteUrl}" style="color: #0a0080; text-decoration: underline;">soitrgpv.ac.in</a>
              </p>

              <p style="margin: 0; font-size: 11px; color: #9ca3af; border-top: 1px solid #e5e7eb; padding-top: 12px;">
                You are receiving this official confirmation because you subscribed to newsletter updates on the SoIT RGPV website.<br />
                ${
                  unsubscribeUrl
                    ? `If you ever wish to opt out, you can <a href="${unsubscribeUrl}" style="color: #0a0080; text-decoration: underline;">unsubscribe here</a> at any time.`
                    : `You can manage your subscription or unsubscribe at any time via the link in our newsletters.`
                }
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

// Generate the plain-text alternative for subscription confirmation.
export function generateWelcomeEmailText({
  appOrigin,
  unsubscribeUrl,
}: WelcomeEmailTemplateOptions): string {
  const newsletterUrl = `${appOrigin}/newsletter`;
  const websiteUrl = appOrigin;

  const lines = [
    "Hello,",
    "",
    "Thank you for subscribing to the SoIT RGPV Newsletter!",
    "",
    "You'll receive updates about:",
    "- School events and campus activities",
    "- Student achievements and projects",
    "- Workshops, hackathons, and technical events",
    "- AI, machine learning, and emerging technologies",
    "- Placements, opportunities, and important announcements",
    "",
    "Our goal is to keep you informed about the latest activities and opportunities from the School of Information Technology, RGPV Bhopal.",
    "",
    "Stay curious, keep learning, and keep building!",
    "",
    "Explore Newsletter & Latest Editions:",
    newsletterUrl,
    "",
    "Visit the SoIT Website:",
    websiteUrl,
    "",
    "Regards,",
    "SoIT RGPV Newsletter Team",
    "School of Information Technology, RGPV Bhopal",
    "Airport Road, Gandhi Nagar, Bhopal, Madhya Pradesh 462033",
    "",
    "--------------------------------------------------",
    "You are receiving this official confirmation because you subscribed to newsletter updates on the SoIT RGPV website.",
  ];

  if (unsubscribeUrl) {
    lines.push(
      `If you ever wish to unsubscribe, you can opt out here: ${unsubscribeUrl}`
    );
  }

  return lines.join("\n");
}

// Generate the HTML template for a published newsletter edition.
export function generateNewsletterHtml({
  issue,
  unsubscribeUrl,
  appOrigin = "https://soitrgpv.ac.in",
}: NewsletterEmailTemplateOptions): string {
  const slug = issue.slug || issue.id;
  const publishedUrl = `${appOrigin.replace(/\/+$/, "")}/newsletter/${slug}`;

  const highlightsHtml = issue.highlights
    .map(
      (h) => `
      <li style="margin-bottom: 8px; color: #374151; font-size: 14px; line-height: 1.6;">
        <span style="color: #e30613; font-weight: bold; margin-right: 6px;">•</span>
        ${h}
      </li>`
    )
    .join("");

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${issue.title} — SoIT RGPV</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f3f4f6; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #1f2937;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color: #f3f4f6; padding: 24px 12px;">
    <tr>
      <td align="center">
        <!-- Main Container -->
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background-color: #ffffff; border-radius: 12px; overflow: hidden; border: 1px solid #e5e7eb; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
          
          <!-- Header Banner -->
          <tr>
            <td style="background-color: #0a0080; padding: 28px 24px; text-align: center;">
              <p style="margin: 0 0 6px 0; color: #ffb300; font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em;">
                School of Information Technology, RGPV Bhopal
              </p>
              <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 800; letter-spacing: -0.02em;">
                Ideas, Innovation &amp; Insights
              </h1>
              <div style="height: 3px; width: 60px; background-color: #e30613; margin: 12px auto 0 auto;"></div>
            </td>
          </tr>

          <!-- Issue Metadata Bar -->
          <tr>
            <td style="background-color: #f9fafb; padding: 12px 24px; border-bottom: 1px solid #e5e7eb; font-size: 12px; color: #4b5563;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="left" style="font-weight: 600; color: #0a0080;">
                    ${issue.issueNumber}
                  </td>
                  <td align="right" style="color: #6b7280;">
                    ${issue.date}
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body Content -->
          <tr>
            <td style="padding: 28px 24px;">
              <span style="display: inline-block; background-color: #eff6ff; color: #0a0080; border: 1px solid #bfdbfe; font-size: 11px; font-weight: 700; text-transform: uppercase; padding: 3px 10px; border-radius: 9999px; margin-bottom: 12px;">
                ${issue.category}
              </span>

              <h2 style="margin: 0 0 16px 0; color: #111827; font-size: 20px; font-weight: 700; line-height: 1.4;">
                ${issue.title}
              </h2>

              <p style="margin: 0 0 20px 0; color: #4b5563; font-size: 15px; line-height: 1.6;">
                ${issue.description}
              </p>

              <!-- Highlights Box -->
              <div style="background-color: #f9fafb; border: 1px solid #e5e7eb; border-left: 4px solid #0a0080; border-radius: 6px; padding: 16px; margin-bottom: 24px;">
                <p style="margin: 0 0 10px 0; font-size: 12px; font-weight: 700; text-transform: uppercase; color: #0a0080; letter-spacing: 0.05em;">
                  Featured Highlights
                </p>
                <ul style="margin: 0; padding-left: 8px; list-style-type: none;">
                  ${highlightsHtml}
                </ul>
              </div>

              <!-- CTA Button -->
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin: 28px 0 12px 0; width: 100%;">
                <tr>
                  <td align="center">
                    <a href="${publishedUrl}" target="_blank" style="display: inline-block; background-color: #e30613; color: #ffffff; text-decoration: none; font-size: 15px; font-weight: 600; padding: 12px 28px; border-radius: 8px; box-shadow: 0 2px 4px rgba(227, 6, 19, 0.2);">
                      Read Full Edition on SoIT Website &rarr;
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f9fafb; padding: 24px; border-top: 1px solid #e5e7eb; text-align: center; font-size: 12px; color: #6b7280; line-height: 1.5;">
              <p style="margin: 0 0 8px 0; font-weight: 600; color: #374151;">
                School of Information Technology (SoIT), RGPV
              </p>
              <p style="margin: 0 0 16px 0;">
                Airport Road, Gandhi Nagar, Bhopal, Madhya Pradesh 462033
              </p>

              <p style="margin: 0; font-size: 11px; color: #9ca3af; border-top: 1px solid #e5e7eb; padding-top: 14px;">
                You are receiving this official institutional email because you registered for SoIT Newsletter updates.<br />
                If you no longer wish to receive these emails, you can
                <a href="${unsubscribeUrl}" style="color: #0a0080; text-decoration: underline;">
                  unsubscribe here
                </a>.
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

// Generate the plain-text alternative for a published newsletter edition.
export function generateNewsletterText({
  issue,
  unsubscribeUrl,
  appOrigin = "https://soitrgpv.ac.in",
}: NewsletterEmailTemplateOptions): string {
  const slug = issue.slug || issue.id;
  const publishedUrl = `${appOrigin.replace(/\/+$/, "")}/newsletter/${slug}`;

  const highlightsText = issue.highlights
    .map((h) => `• ${h}`)
    .join("\n");

  return `
SOIT RGPV MONTHLY NEWSLETTER
Ideas, Innovation & Insights
School of Information Technology, RGPV Bhopal
------------------------------------------------------------
${issue.issueNumber} | ${issue.date}
Category: ${issue.category}

${issue.title}

${issue.description}

FEATURED HIGHLIGHTS:
${highlightsText}

Read the complete edition with full articles, photos, and resources on the website:
${publishedUrl}

------------------------------------------------------------
School of Information Technology (SoIT), RGPV
Airport Road, Gandhi Nagar, Bhopal, Madhya Pradesh 462033

You received this email because you subscribed to SoIT Newsletter updates.
To unsubscribe, visit:
${unsubscribeUrl}
  `.trim();
}
