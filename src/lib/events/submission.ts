import { disposableEmailDomains } from "@/data/calendar/disposable_email_domains";

const blockedDomains = new Set(disposableEmailDomains);
// Add a verified false positive here after review; exact domain matches only.
const allowedDomains = new Set<string>([]);
export const disposableEmailMessage = "Temporary email addresses are not accepted. Please use your regular personal or institute email.";
export function isDisposableEmail(email: string): boolean {
  const domain = email.trim().toLowerCase().split("@")[1]?.replace(/\.$/, "");
  if (!domain || allowedDomains.has(domain)) return false;
  const labels = domain.split(".");
  return labels.some((_, index) => blockedDomains.has(labels.slice(index).join(".")));
}

export function normalizeCoordinatorPhone(value: string): string | null {
  if (!/^\+[0-9 ()-]+$/.test(value.trim())) return null;
  const normalized = value.replace(/[ ()-]/g, "").trim();
  return /^\+[1-9][0-9]{7,14}$/.test(normalized) ? normalized : null;
}

export const invalidGoogleDriveUrlMessage = "Please provide a valid Google Drive HTTPS link.";

export function isValidGoogleDriveUrl(value: string): boolean {
  if (!value || typeof value !== "string") return false;
  try {
    const parsed = new URL(value.trim());
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === "drive.google.com" &&
      !parsed.username &&
      !parsed.password
    );
  } catch {
    return false;
  }
}
